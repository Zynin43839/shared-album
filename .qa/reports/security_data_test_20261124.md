# Data-store and security tests: results (24 November 2026)

Scope: prove or disprove the claims that were still unverified for the stores and the two shared
secrets. Every test ran against a local `wrangler dev` (workerd + local R2 + Durable Objects), not
production.

Requirement basis, read from `C:\Users\TEEREDCOM\Desktop\Work\_refs`:

| Topic | Source | Requirement used |
| --- | --- | --- |
| Anti-automation | `asvs/5.0/en/0x11-V2-Validation-and-Business-Logic.md` | ASVS 2.4.1 (L2) |
| Brute-force controls | `asvs/5.0/en/0x15-V6-Authentication.md` | ASVS 6.3.1 (L1) |
| Lockout testing method | `wstg/.../04-Authentication/03-Weak_Lock_Out_Mechanism.md` | WSTG-ATHN-03 |
| R2 consistency | `cloudflare-docs/.../r2/consistency.mdx` | strongly consistent read-after-write, metadata, delete, list |
| R2 conditional failure | `cloudflare-docs/.../r2/api/.../error-codes.mdx` | code 10031 returns 412 PreconditionFailed |
| R2 object size | `cloudflare-docs/.../r2/platform/limits.mdx` | 5 GiB single-part |
| Durable Object limits | `cloudflare-docs/.../durable-objects/platform/limits.mdx` | 5 GB free plan, 10 GB per object |
| IndexedDB scope | `mdn-content/.../web/api/indexeddb_api` | origin-scoped store, multiple connections |
| Storage quota/eviction | `mdn-content/.../web/api/storage_api` | best-effort buckets, `estimate()`, `persist()` |

## 1. Environment

| Server | Port | Variables | State directory |
| --- | --- | --- | --- |
| A | 8789 | `SYNC_TOKEN=testtoken`, `READ_BUDGET_DAY=100000` | `%TEMP%\opencode\state-auth` |
| B | 8790 / 8792 | `GUEST_MAX=5`, `READ_BUDGET_DAY=12`, `SYNC_TOKEN=testtoken` | `%TEMP%\opencode\state-do` |
| C | 8791 | defaults | fresh |

Port 8790 became unresponsive after a forced kill (a known phantom-listener problem in this
project); the restart phase was moved to 8792 against the same state directory.

## 2. Results

### 2.1 Anti-automation on the event code and the operator token

Command: `python scripts/auth_abuse_test.py --attempts 200`

| Attempts | Responses | Throttled |
| --- | --- | --- |
| 200 wrong event codes | 200 x 403 | 0 |
| 200 wrong operator tokens | 200 x 403 | 0 |
| Correct code afterwards | 200 | n/a |

Result: **finding confirmed**. 400 failed authentications produced no 429, no delay, and no
observable counter. ASVS 2.4.1 and 6.3.1 are not met for these two secrets; WSTG-ATHN-03's lockout
check fails because there is no lockout to test.

### 2.2 R2 pagination and consistency

Command: `python scripts/r2_pagination_test.py --count 200`

| Check | Result |
| --- | --- |
| 200 uploads | 200/200 stored |
| Page walk | 3 pages, 271 items, 271 unique, 0 duplicates |
| Garbage cursor | 200 with **0 items** and no cursor (local R2 did not raise the 10023 error the fallback expects) |
| 20 concurrent writes, one id | 1 x 200, 19 x 412, stored bytes identical to the first write |

The conditional-write result matches Cloudflare's documented 412 PreconditionFailed. The garbage
cursor result is a local behaviour finding: if production R2 also returns an empty page instead of an
error, a guest with a stale cursor sees an empty album until a full reload. The fallback branch in
`handleList` is therefore unproven.

### 2.3 Durable Object counters under concurrency and across a restart

Commands:
`python scripts/do_concurrency_test.py --phase 1`
`python scripts/do_concurrency_test.py --phase 2` (after restart on port 8792, same state directory)

| Check | Expected | Observed |
| --- | --- | --- |
| 10 concurrent uploads, one guest, cap 5 | 5 x 200, 5 x 429 | 5 x 200, 5 x 429 |
| 20 concurrent reads, budget 12 | 12 x 200, 8 x 429 | 12 x 200, 8 x 429 |
| One upload after restart, same guest | 429 `guest_limit` | 429 `guest_limit`, retryAfter 48,385 s |

Both counters are race-free, and the guest counter survives a process restart. A side observation:
the guest counter increments on every attempt, including a 412 conflict, so retrying a duplicate id
burns the guest's daily quota. During the 200-upload run this surfaced as 10 x 429 in the conflict
batch once the cap was crossed.

### 2.4 IndexedDB across two tabs and a reload

Command: `node scripts/queue_multitab_test.mjs`

| Check | Result |
| --- | --- |
| Tab A writes one queued row | 1 row, 53,965 bytes |
| Tab B writes a second row | sees 2 rows |
| Reload tab A | UI restores 2 rows |
| Resume pump | store drains to 0 rows, both items reach the album |

Two tabs share the queue safely, and the automatic resume uploads the restored rows.

### 2.5 Secrets, dependencies, headers

Command: `python scripts/security_scan.py`

| Check | Result |
| --- | --- |
| Secret patterns in the tree | none |
| `.dev.vars` present | no |
| HSTS, nosniff, referrer policy | present |
| CSP `base-uri 'none'`, no Google font origin, `frame-ancestors 'none'` | present |
| `/app.js` revalidates, `/fonts/*` immutable | present |
| `npm audit` | 4 moderate, 0 high, 0 critical; all in the devDependency chain (stryker, minimatch, qs, typed-rest-client) |

## 3. Findings

| ID | Finding | Severity | Evidence |
| --- | --- | --- | --- |
| S-1 | No anti-automation on the event code: 200 wrong guesses, no 429 | High | 2.1 |
| S-2 | No anti-automation on the operator token; comparison is not constant-time | Medium | 2.1 |
| D-1 | Guest quota counts failed attempts (412), so retries consume the daily allowance | Medium | 2.3 |
| D-2 | A garbage cursor returns an empty page locally, so the "fresh first page" fallback is unproven | Medium | 2.2 |
| D-3 | Four moderate dev-only dependency advisories | Low | 2.5 (fixed: the unused `@stryker-mutator/core` devDependency was removed, 0 vulnerabilities left) |

## 4. What this does not prove

Production behaviour, a real Drive round trip, real handsets, venue wifi at 650 guests, and the
edge WAF/bot configuration remain untested. The R2 and DO evidence comes from workerd with local
storage; Cloudflare's own limits are documented, not exercised here.

## 5. Recommended fixes, in order

1. Count failed authentication per IP in `UploadGuard` (for example 30 per 5 minutes) and answer 429
   with `Retry-After`; document it against ASVS 2.4.1. The constant-time compare already exists for
   the event code; apply the same to the operator token.
2. Increment the guest counter only after a successful `put`, or release the reservation on 412/415,
   so retries do not consume the daily quota.
3. Make the list handler treat an empty page with a cursor as a stale cursor and retry once without
   it, instead of relying on R2 throwing.
4. Refresh or accept the four dev advisories, and record the decision.

## 6. Fixes applied after the first run

| Finding | Fix | Test after the fix |
| --- | --- | --- |
| S-1 | Failed authentication is counted per IP in the isolate: 30 failures per 5 minutes, then 429 with `retry-after` and a 300 s block (`AUTH_FAIL_MAX`, `AUTH_FAIL_WINDOW_S`, `AUTH_BLOCK_S`) | `auth_abuse_test.py`: 30 x 403, 10 x 429, correct secret blocked then accepted after the block |
| S-2 | Both secrets use `safeEqual()` (constant-time) and the same failure counter | Same test; code review of `safeEqual` |
| D-1 | Guest slot is reserved before the write and released on 412/507, so only stored files count | `guest_quota_release_test.py`: 2 stored, 10 duplicate attempts (1 stored, 9 x 412), 2 more stored, sixth refused |
| D-2 | `handleList` treats "empty page with a cursor" as a stale cursor and returns the first page once | `r2_pagination_test.py`: garbage cursor returns the 5 items on the first page |
| D-3 | Four moderate advisories, all dev-only (stryker, minimatch, qs, typed-rest-client); no runtime dependency | Decision: accepted for now, revisit before the next release |

Residual after the fix: the failure counter is per isolate, so a distributed attacker spread across
data centres sees a higher ceiling. The durable control is a Cloudflare rate limiting rule at the
edge (documented in `docs/SECURITY.md`); it is the operator's job to configure it in the dashboard.

All four code fixes were re-tested on local workerd; none is deployed to production yet.

## 7. Second-round fixes (same day)

| Item | Fix | Evidence |
| --- | --- | --- |
| Multi-range `Range` | A complex or malformed `Range` is ignored and the whole file is returned with `200`, per RFC 9110 §14.2 | `range_behavior_test.py`: 6/6 (206 single, 206 suffix, 200 multi, 200 malformed, 416 out-of-range, 200 HEAD) |
| Dev advisories | Removed `@stryker-mutator/core`, which was unused (no config, no script) and pulled the vulnerable `typed-rest-client` and `qs` chain | `npm audit`: 0 vulnerabilities |

The first-round findings S-1, S-2, D-1 and D-2 remain closed by the tests in section 6. The cost of the
dependency removal is 179 packages removed from the dev tree; unit, zip, security and the local suite
were re-run afterwards.
