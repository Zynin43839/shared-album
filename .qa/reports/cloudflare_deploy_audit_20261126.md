# Cloudflare deploy audit — 26 Nov 2026

Scope: does the code fit the Workers Free plan it is deployed on, and where is the structure
(spaghetti) likely to cause a deploy or runtime surprise?

Method: static scan of the source (`worker.js`, `app.js`, `sw.js`, `queue.js`, `zip.js`, `text.js`)
against the reference library, then every limit verified against the live Cloudflare documentation on
2026-11-26 (not from memory).

References used (all under `C:\Users\TEEREDCOM\Desktop\Work\_refs`):

| Reference | What it was used for |
|---|---|
| `cloudflare-docs/src/content/docs/workers/platform/limits.mdx` | CPU, subrequests, connections, env vars, size, assets |
| `cloudflare-docs/.../durable-objects/platform/limits.mdx` | SQLite-only on Free, 5 GB, 10 GB per object |
| `security-audit-skill/.../CLOUD-AND-DEPLOYMENT.md` | deploy/identity/secret checklist |
| `security-audit-skill/.../RESOURCE-EXHAUSTION-AND-AVAILABILITY.md` | exhaustion review |
| `nodebestpractices/sections/errorhandling` | swallowed errors |
| `airbnb/javascript` | function size, nesting, naming |

Live pages fetched 2026-11-26: Workers limits (page modified 2026-11-25) and Durable Object limits
(modified 2026-11-13). Numbers quoted below come from those pages.

## Limits vs this Worker

| Limit (Free) | Value | This project | Headroom |
|---|---|---|---|
| Worker size | 64 MiB | 46.7 KiB upload | huge |
| Startup | 1 s | no work in global scope except two token-cache variables | huge |
| CPU per request | 10 ms | bundle measured p90 8.0 ms, list ~4 ms | **thin** |
| Subrequests per invocation | 50 | `/api/page` 8 reads + guard ≈ 9; archive run was 24 × 4 > 50 | **fixed, see F1** |
| Simultaneous connections | 6 | `/api/page` `Promise.all` over 8 keys | queued, not failed |
| Env vars | 64 × 5 KB | 25 | fine |
| Static assets | 20,000 × 25 MiB | 48 files, 4.5 MB | fine |
| `_headers` rules | 100 | 11 | fine |
| Cron triggers | 5 | 1 | fine |
| DO classes / storage | 100 / 5 GB | 2 classes, bytes | fine |
| Log per request | 256 KB | one error line per failure | fine |

## Findings

### F1 — The archive batch could not fit the free subrequest budget (fixed)

`src/worker.js` sized the cron batch at 24 files with the comment "one archived object costs 2 fetches
and the free plan allows 50". That premise is wrong. One object costs **four** subrequests: `R2.get`,
the Drive resumable session, the Drive `PUT`, and the `synced/` marker `put`. The R2 list calls for the
scan are extra, and a cold isolate also spends one on the Google token.

24 × 4 = 96 > 50, so a free-plan run would push about 12 files and fail the rest with subrequest
errors, every 15 minutes. The feature is currently off (`DRIVE_FOLDER_ID` empty), so nothing was lost,
but enabling it would have produced a slow, noisy archive.

Fix: `syncBatchLimit(env)` derives the batch from `SYNC_SUBREQUEST_BUDGET` (default 50), 4 subrequests
per object and a 10-subrequest reserve for the scan and token. Free: 10 files; Paid (budget 10000): 24.
Applied to both the cron and `/api/sync?limit=`. One unit test pins the arithmetic (unit 29 → 30).
Documents updated: API-CONTRACT, SRS, C4, PROCESS-FLOWS, SEQUENCE-DIAGRAMS, ADR, GLOSSARY, LIMITATIONS
(TH and EN) now state 10 on Free / 24 on Paid and the correct per-file cost.

### F2 — An empty `EVENT_CODE` opens the album (open, by design, now easier to trigger)

`authOk()` returns true when `EVENT_CODE` is unset (`src/worker.js:972`). That is intentional for a
public album, but the new `wrangler.ci.toml` carries no variables (by design), so a Workers Builds deploy
that runs before the dashboard variables exist publishes the album without a code.

Mitigation that already exists: `scripts/prod_test.py` fails P01/P02 when a wrong code is accepted, so a
post-deploy probe catches it. Recommendation: run the probe as the first step after any Git deploy
(the runbook says so) and never treat a green build as a green deploy.

### F3 — `public/app.js` is a 3,398-line module (open, maintainability)

126 functions in one file: UI rendering, IndexedDB queue, image preparation, card drawing, i18n, ZIP
plumbing. Max brace depth 6. This is the strongest "spaghetti" signal in the repo. It is not a deploy
risk today (it ships at 46 KiB gzipped with the rest), but it makes every change riskier and it is what
a reviewer will notice first.

A safe split, in dependency order, each step shippable on its own: `queue.js` consumer → `photo.js`
(prep/resize/HEIC), `card.js` (draw/export), `album.js` (grid, search, paging), leaving `app.js` as
wiring. No behaviour change; the existing UI suite (22 checks) is the safety net.

### F4 — Eight parallel R2 reads against six connections (open, latency only)

`/api/page` reads up to `BUNDLE_MAX = 8` keys with `Promise.all`. The platform queues the seventh and
eighth until headers arrive; it does not fail. Measured p90 8 ms already accounts for this. No action
needed, but it explains why 8 is the practical ceiling.

### F5 — CPU headroom is thin (open, monitor)

The bundle endpoint was measured at 8.0 ms p90 against a 10 ms ceiling on the free plan; the code caps
bytes (620 KB) and parts (200 KB) for exactly this reason. There is no room to raise either cap without
moving to Workers Paid. Keep the measurement next to the constant; it already is.

### F6 — Swallowed errors hide failures (open, small)

24 `catch {}`/`catch { /* … */ }` in `app.js`, plus `sw.js` install (`catch(() => {})`) and the cron
(`.catch(() => {})`). The service-worker one means a failed precache leaves the guest without an offline
shell and no signal that it happened. Recommendation: keep the user-facing silence, add a
`console.warn` with a code, and let `wrangler tail` show it.

### F7 — Rate limit is per isolate (documented, accepted)

`AUTH_FAIL_MAX` lives in module scope, so each isolate counts separately. Documented as an ASVS 2.4.1
attempt in `SECURITY.md`; a distributed guesser gets more attempts than the header suggests. Accept for
a portfolio album; a Durable Object counter would make it global.

## What is healthy (checked, not assumed)

- Config: 25 env vars (ceiling 64), 11 `_headers` rules (100), 48 assets (20,000), one cron (5).
- Bundle 46.7 KiB against 64 MiB; no work in global scope, so startup is far from 1 s.
- Durable Objects are SQLite-backed, which is the only backend the Free plan offers.
- No secret in the tracked tree: scanned 340 text files for keys, tokens, emails and phone numbers.
- `wrangler.ci.toml` is guarded by `scripts/check_configs.py` (no `[vars]`, `keep_vars = true`, same
  name/bindings/cron as `wrangler.toml`).
- The archive is currently disabled (`DRIVE_FOLDER_ID` empty), so F1 had no live effect.

## Not covered by this audit

The card renderer's canvas paths, the ZIP writer's byte layout, and the Google Drive request shapes were
read only at their boundaries; they are covered by their own tests, not by this scan. No live probing was
done beyond the read-only production suites recorded in `.qa/reports/deploy_20261126.md`.
