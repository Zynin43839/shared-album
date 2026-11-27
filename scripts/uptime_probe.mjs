#!/usr/bin/env node
/**
 * Uptime probe for the live album. No secrets: it only needs the public host.
 *
 * It checks the four things that fail silently in production:
 *   1. the page is served, and it is the album, not an error page
 *   2. a missing or wrong event code is refused (403). If the dashboard values are
 *      lost on a deploy, EVENT_CODE becomes empty and a request without a code
 *      returns 200 - so this probe catches the exact failure the build can cause.
 *   3. an unknown path returns the branded 404 page (a blank 404 means the Worker
 *      fallback regressed)
 *   4. the album still carries the noindex header
 *
 * Run: node scripts/uptime_probe.mjs
 * Exit code 0 when every check passes; non-zero on the first summary failure.
 */
const BASE = (process.env.BASE_URL || 'https://shared-album.rj-wedding.workers.dev').replace(/\/+$/, '');
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

function get(path, headers = {}) {
  return fetch(BASE + path, {
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
}

const home = await get('/');
const homeText = await home.text();
check('homepage answers 200', home.status === 200, String(home.status));
check('homepage is the album', homeText.includes('The Shared Album'));
check('noindex header present', (home.headers.get('x-robots-tag') || '').includes('noindex'),
  home.headers.get('x-robots-tag') || 'missing');
check('CSP present', Boolean(home.headers.get('content-security-policy')));

for (const [label, path] of [
  ['no code', '/api/config'],
  ['wrong code', '/api/config?e=definitely-wrong'],
]) {
  const res = await get(path);
  await res.text();
  check(`config refuses ${label}`, res.status === 403, String(res.status));
}

const missing = await get('/uptime-probe-no-such-path', { accept: 'text/html' });
const missingText = await missing.text();
check('unknown path serves the 404 page',
  missing.status === 404 && missingText.includes('ไม่พบหน้านี้'),
  `${missing.status}, ${missingText.length} bytes`);

const failed = results.filter((r) => !r.ok);
console.log(`\nRESULT: ${failed.length ? 'FAIL' : 'PASS'} (${results.length - failed.length}/${results.length})`);
process.exit(failed.length ? 1 : 0);
