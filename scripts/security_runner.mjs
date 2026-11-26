/**
 * Runs the security suite against throwaway local servers, and a read-only pass
 * against production.
 *
 *   node scripts/security_runner.mjs          # phases A + B + C (local)
 *   node scripts/security_runner.mjs --prod   # P-series, read-only, live host
 *
 * Why phases: the ceiling that matters (read budget) is per UTC day inside a
 * Durable Object, so it can only be asserted exactly on a fresh state; the upload
 * limiter only becomes reachable when UPLOAD_MAX is small; and the bulk of the
 * cases write objects. Each phase therefore gets its own wiped state directory,
 * its own server, and its own variables.
 *
 * Writes docs/reports/security-<stamp>.md with every case line.
 */
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const ROOT = process.cwd();
const CODE = 'demo-code';
const TOKEN = 'test-sync-token';
const PROD_MODE = process.argv.includes('--prod');
// The default host is the live deployment. Point BASE_URL elsewhere to test another copy.
const PROD = (process.env.BASE_URL || 'https://shared-album.rj-wedding.workers.dev').replace(/\/+$/, '');
const PROD_CODE = process.env.EVENT_CODE || 'demo-2027';
const PY = process.platform === 'win32' ? 'python' : 'python3';
const WRANGLER = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const results = [];
let server = null;
let port = 8795;
let persistDir = '';

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

/**
 * A port nothing is listening on.
 *
 * Fixed ports collided with workerd processes left behind by earlier runs: the
 * old listener accepts the connection and never answers, so the new server looks
 * dead. Asking the OS for a free port removes the whole class of confusion.
 */
function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port: p } = srv.address();
      srv.close(() => resolve(p));
    });
  });
}

const env = {
  ...process.env,
  PYTHONIOENCODING: 'utf-8',
};

function run(label, cmd, args, extraEnv = {}, timeout = 10 * 60 * 1000) {
  const started = Date.now();
  process.stdout.write(`\n▶ ${label}\n`);
  const r = spawnSync(cmd, args, {
    cwd: ROOT,
    env: { ...env, ...extraEnv },
    timeout,
    encoding: 'utf-8',
    shell: false,
  });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const ok = r.status === 0;
  results.push({ label, ok, ms: Date.now() - started, out });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (!ok) console.log(out.split(/\r?\n/).slice(-10).join('\n'));
  return ok;
}

async function waitForServer(base, code, timeoutMs = 90_000) {
  const t0 = Date.now();
  let last = 'no answer';
  let n = 0;
  while (Date.now() - t0 < timeoutMs) {
    n += 1;
    try {
      // cold-start measured 1.6 s; a 1.5 s cap aborted every attempt before an answer
      const r = await fetch(`${base}/api/config?e=${code}`, { signal: AbortSignal.timeout(10000) });
      last = `HTTP ${r.status}`;
      if (r.ok) return true;
      if (n === 1) console.log(`  waiting: ${last} from /api/config`);
    } catch (e) {
      last = `${type_ok(e)}`;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  console.log(`  last answer before timeout: ${last}`);
  return false;
}

function type_ok(e) {
  return (e && e.cause && e.cause.code) || (e && e.name) || 'error';
}

async function stopServer() {
  if (!server) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
  server = null;
  // workerd releases its cache handles a moment after the tree dies; without this
  // the next phase cannot wipe the directory (EBUSY on Windows)
  await sleep(900);
}

async function startServer(vars, phaseId) {
  // one directory per phase: deleting the previous one immediately after a kill is
  // racy on Windows, and a fresh directory gives a fresh read counter anyway
  persistDir = path.join(ROOT, '.wrangler', `security-run-${phaseId}`);
  try {
    rmSync(persistDir, { recursive: true, force: true });
  } catch {
    /* still locked from an earlier run; a new directory name is used below */
  }
  if (persistDir) persistDir = path.join(persistDir, String(Date.now()).slice(-6));
  const base = `http://127.0.0.1:${port}`;

  try {
    const r = await fetch(`${base}/api/config?e=${CODE}`, { signal: AbortSignal.timeout(1200) });
    if (r.ok) throw new Error(`port ${port} already serving; stop it or set SECURITY_PORT`);
  } catch (e) {
    if (String(e.message).includes('already serving')) throw e;
  }

  const varArgs = [];
  for (const [k, v] of Object.entries({ EVENT_CODE: CODE, SYNC_TOKEN: TOKEN, ...vars })) {
    varArgs.push('--var', `${k}:${v}`);
  }

  console.log(`\nstarting wrangler dev on :${port} (fresh state)`);
  server = spawn(
    process.execPath,
    [WRANGLER, 'dev', '--port', String(port), '--local', '--persist-to', persistDir, ...varArgs],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let log = '';
  const keep = (b) => { log = (log + b.toString()).slice(-4000); };
  server.stdout.on('data', keep);
  server.stderr.on('data', keep);

  if (!(await waitForServer(base, CODE))) {
    await stopServer();
    throw new Error(`dev server did not answer within 90 s:\n${log.split(/\r?\n/).slice(-8).join('\n')}`);
  }
  console.log('dev server ready');
  return base;
}

async function purgeLocal(base) {
  try {
    const r = await fetch(`${base}/api/purge`, {
      method: 'POST',
      headers: { 'x-purge-token': TOKEN, 'content-type': 'application/json' },
      body: JSON.stringify({ prefix: 'm/', limit: 900 }),
    });
    const d = await r.json();
    console.log(`cleanup: deleted ${d.deleted} test object(s)`);
  } catch {
    /* the state dir is wiped on the next phase anyway */
  }
}

async function phaseA() {
  port = await freePort();
  const base = await startServer({ READ_BUDGET_DAY: '12' }, 'a');
  try {
    run('XSS1: a guest name is text, not markup', process.execPath, ['scripts/security_xss_test.mjs'], {
      BASE_URL: base,
      EVENT_CODE: CODE,
    });
    run('S-series: auth, upload, sniffing, traversal, headers (25 cases)', PY, [
      'scripts/security_test.py', '--base', base, '--code', CODE,
    ]);
    await purgeLocal(base);
  } finally {
    await stopServer();
  }
}

async function phaseB() {
  port = await freePort();
  const budget = 5;
  const base = await startServer({ READ_BUDGET_DAY: String(budget) }, 'b');
  try {
    run(`B-series: the read ceiling is exactly ${budget} (6 cases)`, PY, [
      'scripts/security_budget_test.py', '--base', base, '--code', CODE, '--budget', String(budget),
    ]);
  } finally {
    await stopServer();
  }
}

async function phaseC() {
  port = await freePort();
  const max = 5;
  const base = await startServer({ UPLOAD_MAX: String(max), UPLOAD_WINDOW_S: '60' }, 'c');
  try {
    run(`G-series: upload limiter at ${max} + burst safety (5 cases)`, PY, [
      'scripts/security_guard_test.py', '--base', base, '--code', CODE, '--token', TOKEN, '--max', String(max),
    ]);
    await purgeLocal(base);
  } finally {
    await stopServer();
  }
}

async function phaseD() {
  port = await freePort();
  // a cutoff in the past: the same server the guests get after 28 Nov, moved here
  const base = await startServer({ UPLOAD_UNTIL: '2020-01-01T00:00:00+07:00' }, 'd');
  try {
    run('U-series: the upload window is closed, the album still reads (5 cases)', PY, [
      'scripts/upload_closed_test.py', '--base', base, '--code', CODE,
    ]);
    await purgeLocal(base);
  } finally {
    await stopServer();
  }
}

async function prodPhase() {
  run('P-series: live host, read-only (10 cases)', PY, [
    'scripts/security_test.py', '--prod', '--base', PROD, '--code', PROD_CODE,
  ], { BASE_URL: PROD, EVENT_CODE: PROD_CODE });
}

function report() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = path.join(ROOT, 'docs', 'reports');
  mkdirSync(dir, { recursive: true });
  const pass = results.filter((r) => r.ok).length;
  const lines = [
    `# Security suite ${PROD_MODE ? '(production, read-only)' : '(local, 4 phases)'} : ${stamp}`,
    '',
    PROD_MODE
      ? `Host: \`${PROD}\` (no writes, no budget exhaustion)`
      : `Phases: A (S + XSS, READ_BUDGET_DAY=12) · B (exact read ceiling, 5) · C (upload limiter, 5) · D (upload window closed, 5)`,
    '',
    '| phase | result | time |',
    '|---|---|---|',
    ...results.map((r) => `| ${r.label} | ${r.ok ? 'PASS' : 'FAIL'} | ${(r.ms / 1000).toFixed(1)}s |`),
    '',
    `**${pass}/${results.length} suites passed.**`,
    '',
    '## Case output',
    '',
    ...results.map((r) => [`### ${r.label} : ${r.ok ? 'PASS' : 'FAIL'}`, '', '```', r.out.trim().slice(-6000), '```', ''].join('\n')),
    'Derived from the Cloudflare `security-audit-skill`: each case names a boundary and',
    'asserts the result that boundary must produce.',
  ];
  const file = path.join(dir, `security-${stamp}.md`);
  writeFileSync(file, lines.join('\n'), 'utf-8');
  console.log(`\nreport: ${file}`);
}

try {
  const only = process.env.SEC_ONLY || '';
  if (PROD_MODE) {
    await prodPhase();
  } else if (only) {
    if (only.includes('a')) await phaseA();
    if (only.includes('b')) await phaseB();
    if (only.includes('c')) await phaseC();
    if (only.includes('d')) await phaseD();
  } else {
    await phaseA();
    await phaseB();
    await phaseC();
    await phaseD();
  }
} catch (e) {
  results.push({ label: 'runner', ok: false, ms: 0, out: String(e.message) });
  console.error(`\nRUNNER FAILED: ${e.message}`);
} finally {
  await stopServer();
  report();
}

const bad = results.filter((r) => !r.ok);
console.log(`\n${bad.length ? 'RESULT: FAIL' : 'RESULT: PASS'} (${results.length - bad.length}/${results.length})`);
process.exit(bad.length ? 1 : 0);
