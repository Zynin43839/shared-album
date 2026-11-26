/**
 * The media route obeys the album clock.
 *
 * A photo URL can be shared outside the album, so the only thing that ends it is
 * EXPIRES_AT: after that date /i/ must answer 410 even when the object is still in
 * the bucket and the key is correct.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

const BYTES = new Uint8Array([1, 2, 3, 4]);

function envWithExpiry(expiresAt) {
  return {
    EVENT_CODE: 'demo-code',
    EXPIRES_AT: expiresAt,
    BUCKET: {
      async head() {
        return {
          size: BYTES.length,
          httpEtag: '"test-etag"',
          writeHttpMetadata(headers) {
            headers.set('content-type', 'image/jpeg');
          },
        };
      },
      async get() {
        return { body: BYTES };
      },
    },
  };
}

const media = () => new Request('https://album.test/i/m/abc-123.jpg');

test('media is refused after EXPIRES_AT', async () => {
  const res = await worker.fetch(media(), envWithExpiry('2020-01-01T00:00:00Z'));
  assert.equal(res.status, 410);
  assert.deepEqual(await res.json(), { error: 'expired' });
});

test('media still serves before EXPIRES_AT', async () => {
  const res = await worker.fetch(media(), envWithExpiry('2099-01-01T00:00:00Z'));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  assert.equal((await res.arrayBuffer()).byteLength, BYTES.length);
});

test('an unset EXPIRES_AT keeps the album readable', async () => {
  const res = await worker.fetch(media(), envWithExpiry(''));
  assert.equal(res.status, 200);
});
