/**
 * One command that runs every automated test and prints a verdict.
 *
 *   node scripts/test_runner.mjs --suite local    # boots its own dev server
 *   node scripts/test_runner.mjs --suite prod     # read-only against the live album
 *   node scripts/test_runner.mjs --suite all
 *
 * Why a runner instead of npm-run-all: the local suites need a server, and a
 * server left running is exactly how this project froze a laptop once. The
 * runner starts one wrangler dev, waits for /api/config, runs the suites in a
 * fixed order, and kills the process tree in a finally block.
 *
 * Writes docs/reports/test-<stamp>.md so a failure has a record.
 */
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';

const ROOT = process.cwd();
const PORT = Number(process.env.TEST_PORT) || 8787;
const LOCAL = `http://127.0.0.1:${PORT}`;
const PROD = 'https://shared-album.shared-album.workers.dev';
const PY = process.platform === 'win32' ? 'python' : 'python3';
const WRANGLER = path.join(ROOT, 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const SUITE = arg('--suite', 'all');

const results = [];
let server = null;

const baseEnv = (url, code) => ({
  ...process.env,
  BASE_URL: url,
  EVENT_CODE: code,
  PYTHONIOENCODING: 'utf-8',
});

function run(label, cmd, args, { cwd = ROOT, env, timeout = 20 * 60 * 1000 } = {}) {
  const started = Date.now();
  process.stdout.write(`\n▶ ${label}\n`);
  const r = spawnSync(cmd, args, { cwd, env, timeout, encoding: 'utf-8', shell: false });
  const ms = Date.now() - started;
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const tail = out.trim().split(/\r?\n/).slice(-3).join(' | ').slice(0, 400);
  const ok = r.status === 0;
  results.push({ label, ok, ms, tail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${(ms / 1000).toFixed(1)}s`);
  if (!ok) console.log(`      ${tail}`);
  return ok;
}

async function waitForServer(url, code, timeoutMs = 90_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/config?e=${code}`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

function stopServer() {
  if (!server) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    server.kill('SIGTERM');
  }
  server = null;
}

async function startServer() {
  // A server left on the port from an earlier run used to consume the whole
  // 90 s wait and look like a broken app. Say it plainly instead.
  try {
    const r = await fetch(`${LOCAL}/api/config?e=demo-code`, { signal: AbortSignal.timeout(1500) });
    if (r.ok) throw new Error(`port ${PORT} is already serving - stop that server first (or set TEST_PORT)`);
  } catch (e) {
    if (String(e.message).includes('already serving')) throw e;
    // nothing listening: good
  }
  console.log(`starting wrangler dev on :${PORT}`);
  server = spawn(process.execPath, [WRANGLER, 'dev', '--port', String(PORT), '--local'], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  const keep = (buf) => { log = (log + buf.toString()).slice(-4000); };
  server.stdout.on('data', keep);
  server.stderr.on('data', keep);
  let exited = null;
  server.on('exit', (code) => { exited = code; });

  const started = Date.now();
  while (Date.now() - started < 90_000) {
    if (exited !== null) {
      server = null;
      throw new Error(`wrangler dev exited with code ${exited}:\n${log.split(/\r?\n/).slice(-6).join('\n')}`);
    }
    try {
      const r = await fetch(`${LOCAL}/api/config?e=demo-code`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) { console.log('dev server ready'); return; }
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 1200));
  }
  server = null;
  throw new Error(`dev server did not answer within 90 s:\n${log.split(/\r?\n/).slice(-8).join('\n')}`);
}

async function localSuites() {
  await startServer();
  const env = baseEnv(LOCAL, 'demo-code');
  try {
    run('unit — lib, util, upload guard', process.execPath,
      ['--test', 'tests/lib.test.mjs', 'tests/util.test.mjs', 'tests/guard.test.mjs'], { env });
    run('zip writer → valid archive', process.execPath, ['scripts/zip_test.mjs'], { env });
    run('zip archive inspection', PY, ['scripts/verify_zip.py'], { env });
    run('a11y — axe, zero violations', process.execPath, ['scripts/a11y_test.mjs'], { env });
    run('device matrix — 11 phone profiles', process.execPath, ['scripts/device_matrix.mjs'], { env });
    run('venue simulation — 11 conditions', process.execPath, ['scripts/venue_sim_test.mjs'], { env });
  } finally {
    stopServer();
  }
}

async function headerCheck() {
  const started = Date.now();
  const need = [
    'content-security-policy',
    'x-content-type-options',
    'referrer-policy',
    'x-frame-options',
    'permissions-policy',
    'strict-transport-security',
  ];
  const missing = [];
  for (const url of [`${PROD}/?e=demo-2027`, `${PROD}/api/config?e=demo-2027`]) {
    const h = (await fetch(url)).headers;
    for (const k of need) if (!h.get(k)) missing.push(`${url} → ${k}`);
  }
  const ok = missing.length === 0;
  results.push({
    label: 'security headers on document + API',
    ok,
    ms: Date.now() - started,
    tail: ok ? 'all six present' : missing.join(' | '),
  });
  console.log(`${ok ? 'PASS' : 'FAIL'}  security headers  ${ok ? 'all six present' : missing.join(' | ')}`);
}

async function prodSuites() {
  await headerCheck();
  const env = baseEnv(PROD, 'demo-2027');
  run('production smoke — Chromium + WebKit', process.execPath, ['scripts/prod_smoke.mjs'], { env });
  run('production suite — read-only', PY,
    ['scripts/prod_test.py', '--base', PROD, '--code', 'demo-2027', '--skip-upload'], { env });
}

function report() {
  const pass = results.filter((r) => r.ok).length;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const dir = path.join(ROOT, 'docs', 'reports');
  mkdirSync(dir, { recursive: true });
  const md = [
    `# Test run ${new Date().toISOString()}`,
    '',
    `Suite: **${SUITE}** — ${pass}/${results.length} passed`,
    '',
    '| test | result | time | detail |',
    '|---|---|---|---|',
    ...results.map((r) => `| ${r.label} | ${r.ok ? 'PASS' : 'FAIL'} | ${(r.ms / 1000).toFixed(1)} s | ${r.tail.replace(/\|/g, '/')} |`),
    '',
  ].join('\n');
  const file = path.join(dir, `test-${stamp}.md`);
  writeFileSync(file, md, 'utf-8');
  console.log(`\nreport: ${path.relative(ROOT, file)}`);
}

try {
  if (SUITE === 'local' || SUITE === 'all') await localSuites();
  if (SUITE === 'prod' || SUITE === 'all') await prodSuites();
} catch (e) {
  console.error('runner stopped:', e.message);
  results.push({ label: 'runner', ok: false, ms: 0, tail: String(e.message) });
} finally {
  stopServer();
}

report();
const pass = results.filter((r) => r.ok).length;
console.log(`\nRESULT: ${pass === results.length ? 'PASS' : 'FAIL'} (${pass}/${results.length})`);
process.exit(pass === results.length ? 0 : 1);
