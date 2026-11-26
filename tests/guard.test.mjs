/**
 * Unit tests for the upload guard (src/worker.js -> UploadGuard).
 *
 * The guard exists to stop a runaway client, not to police a wedding: the
 * defaults (300 uploads / 5 min / IP) are deliberately loose because the whole
 * party shares the venue's public IP.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { UploadGuard, syncBatchLimit } from '../src/worker.js';

const call = (guard, body) =>
  guard.fetch(new Request('https://guard/check', { method: 'POST', body: JSON.stringify(body) }));

test('allows exactly max uploads, then refuses', async () => {
  const g = new UploadGuard({}, {});
  const results = [];
  for (let i = 0; i < 5; i += 1) {
    results.push((await call(g, { ip: '203.0.113.7', max: 3, windowS: 60 })).status);
  }
  assert.deepEqual(results, [200, 200, 200, 429, 429]);
});

test('two phones behind one NAT share one bucket', async () => {
  const g = new UploadGuard({}, {});
  await call(g, { ip: '203.0.113.7', max: 2, windowS: 60 });
  await call(g, { ip: '203.0.113.7', max: 2, windowS: 60 });
  const third = await call(g, { ip: '203.0.113.7', max: 2, windowS: 60 });
  assert.equal(third.status, 429);
});

test('a different address keeps its own budget', async () => {
  const g = new UploadGuard({}, {});
  for (let i = 0; i < 3; i += 1) await call(g, { ip: '198.51.100.1', max: 2, windowS: 60 });
  const other = await call(g, { ip: '198.51.100.2', max: 2, windowS: 60 });
  assert.equal(other.status, 200);
});

test('the window rolls over', async () => {
  const g = new UploadGuard({}, {});
  for (let i = 0; i < 3; i += 1) await call(g, { ip: '192.0.2.9', max: 2, windowS: 0.05 });
  const blocked = await call(g, { ip: '192.0.2.9', max: 2, windowS: 0.05 });
  assert.equal(blocked.status, 429);
  await new Promise((r) => setTimeout(r, 90));
  const after = await call(g, { ip: '192.0.2.9', max: 2, windowS: 0.05 });
  assert.equal(after.status, 200);
});

test('a missing body never throws', async () => {
  const g = new UploadGuard({}, {});
  const r = await g.fetch(new Request('https://guard/check', { method: 'POST', body: 'not json' }));
  assert.equal(r.status, 200);
});

test('a refused read does not spend the daily budget or write storage', async () => {
  const store = new Map();
  let writes = 0;
  const state = {
    storage: {
      get: async (key) => store.get(key),
      put: async (key, value) => {
        writes += 1;
        store.set(key, value);
      },
    },
  };
  const g = new UploadGuard(state, {});
  const statuses = [];
  for (let i = 0; i < 8; i += 1) {
    statuses.push((await call(g, { op: 'readRoom', max: 3 })).status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 429, 429, 429, 429, 429]);
  assert.equal(store.get('reads').n, 3, 'the counter stops at max');
  assert.equal(writes, 3, 'only the allowed reads wrote storage');
});

test('allowed reads keep counting up to max', async () => {
  const store = new Map();
  const state = {
    storage: {
      get: async (key) => store.get(key),
      put: async (key, value) => store.set(key, value),
    },
  };
  const g = new UploadGuard(state, {});
  const used = [];
  for (let i = 0; i < 3; i += 1) {
    used.push((await (await call(g, { op: 'readRoom', max: 3 })).json()).used);
  }
  assert.deepEqual(used, [1, 2, 3]);
});

test('the archive batch stays inside the subrequest budget', () => {
  // Free plan: 50 subrequests, 4 per archived object, 10 reserved for the scan
  // and the Google token, so 10 objects fit and 24 does not.
  assert.equal(syncBatchLimit({}), 10);
  assert.equal(syncBatchLimit({ SYNC_BATCH: '24' }), 10);
  assert.equal(syncBatchLimit({ SYNC_SUBREQUEST_BUDGET: '10000' }), 24);
  assert.equal(syncBatchLimit({ SYNC_SUBREQUEST_BUDGET: '30' }), 5);
  assert.equal(syncBatchLimit({ SYNC_SUBREQUEST_BUDGET: '1' }), 1);
});
