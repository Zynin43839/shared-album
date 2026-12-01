# Deploying from Git (Workers Builds)

**Status: connected 27 Nov 2026.** The Worker deploys from `production` with
`npx wrangler deploy -c wrangler.ci.toml`. First build: version `c0d7a155`. Preview builds are off
(`wrangler preview` is gone in Wrangler 4, and Version URLs are not issued for Workers with Durable
Objects). Evidence: `.qa/reports/deploy_20261127.md`.

The Worker can be deployed from a push instead of from a laptop. This document is the runbook; the
connection itself is a dashboard action, done once.

## How it fits together

```
push to a non-production branch  ->  Workers Builds preview  ->  preview URL  ->  test
merge to the production branch   ->  Workers Builds deploy   ->  live worker  ->  verify
```

Two files matter:

| File | Purpose |
|---|---|
| `wrangler.ci.toml` | The config Workers Builds uses. No event values inside; `keep_vars = true` |
| `wrangler.toml` | Local development only (`demo-code`, demo dates) |

`wrangler.prod.toml` stays git-ignored and is only for a manual deploy from a machine that holds the
real values.

## One-time setup (dashboard)

1. **Variables first.** Workers & Pages → `shared-album` → Settings → Variables & Secrets. Make sure every
   runtime value exists there before any build runs, because the CI config supplies none:

   | Variable | Notes |
   |---|---|
   | `EVENT_NAMES`, `EVENT_TITLE`, `EVENT_DATE` | what the cover shows |
   | `EVENT_CODE` | the value in `?e=`; empty means open to everyone |
   | `EXPIRES_AT`, `UPLOAD_UNTIL` | the two clocks (ISO 8601 with offset) |
   | `MAX_PHOTO_MB`, `MAX_VIDEO_MB`, `MAX_PIXELS` | upload caps |
   | `GUEST_MAX`, `AUTH_FAIL_MAX`, `AUTH_FAIL_WINDOW_S`, `AUTH_BLOCK_S` | quotas and throttles |
   | `PUBLIC_MEDIA_BASE` | empty, or the R2 custom domain |
   | `SYNC_MIN_BATCH`, `SYNC_ON_FAIL`, `SYNC_CONCURRENCY`, `DRIVE_FOLDER_ID` | archive; leave `DRIVE_FOLDER_ID` empty to keep it off |

   Secrets (`SYNC_TOKEN`, `GOOGLE_*`) are set separately and are never deleted by a deploy.

2. **Connect the repository.** Settings → Builds → Connect → GitHub → `Zynin43839/shared-album`.
   - Production branch: `production` (create it from `main` when the first preview passes)
   - Build command: leave empty (there is nothing to compile)
   - Deploy command: `npx wrangler deploy -c wrangler.ci.toml`
   - Preview command: `npx wrangler preview -c wrangler.ci.toml`

3. **First preview.** Push any commit to a branch that is not `production`. Workers Builds builds it and
   prints a Preview URL under Deployments → Previews.

## Testing a preview before it goes live

Run the read-only suites against the preview host, in this order:

```bash
python scripts/prod_test.py --base <preview-url> --code <event-code> --skip-upload
```

```bash
BASE_URL=<preview-url> EVENT_CODE=<event-code> node scripts/security_runner.mjs --prod
```

```bash
BASE_URL=<preview-url> EVENT_CODE=<event-code> node scripts/fonts_test.mjs
```

All three must pass before the branch is merged. The preview shares the production R2 bucket, so keep
these runs read-only (`security_runner.mjs --prod` is; `prod_test.py --skip-upload` is).

## Promoting

Merge the tested branch into `production`. Workers Builds deploys it and the live host changes.
Then run the same three suites against `https://shared-album.keepsakestudio.workers.dev` and record the new
version ID in `SESSION_HANDOFF.md` and `.qa/reports/`.

## Rolling back

Dashboard → Deployments → pick the previous version → Rollback. Or from a machine:

```bash
npx wrangler rollback -c wrangler.prod.toml
```

## Why the values are not in the repository

`EVENT_CODE` is the only credential a guest has. Keeping it in the dashboard means the public repo can be
shared as a portfolio piece without handing out the key to the live album. `keep_vars = true` is what
stops a deploy from wiping the dashboard values.

## If a deploy loses the code

The album answers 403 to every guest. Check Variables & Secrets first, then the build log. The probe
`prod_test.py --skip-upload` fails on the first 403 and names the case, so run it right after any deploy.\n
## Who deploys, and from where (rule, 30 Nov 2026)

Production deploys come from the pipeline: a merge into `production` starts a Workers Build that runs
`npx wrangler deploy -c wrangler.ci.toml`. A deploy from a laptop is an exception, not a second route.

**Never** run `wrangler deploy -c wrangler.prod.toml` from a working copy unless all three hold:

1. the checkout is the `production` branch, and `git rev-parse --short HEAD` equals the commit on
   `origin/production`;
2. the pipeline is known to be unavailable, and the reason is written down (build integration
   disconnected, Actions disabled, an outage);
3. the report states the branch, the commit SHA, the worker name, the version id, and what was verified
   afterwards.

Why the rule exists: on 28-30 Nov the GitHub token expired, Actions were disabled for the account, and
Workers Builds stopped firing. Work was merged to `main` but production kept serving an older build,
while manual `wrangler deploy` runs pushed code the pipeline did not know about. Nothing was lost, but
"which commit is live?" stopped being answerable from the repository alone.

**The demo worker is separate.** `keepsake-studio` (wrangler.demo.toml) exists so the portfolio can
link a working app without exposing an event. Deploying it by hand at any time is expected.

## Variables a pipeline deploy needs (dashboard)

`wrangler.ci.toml` carries no `[vars]`: every runtime value lives in the dashboard and `keep_vars`
stops a deploy wiping them. The full list is in the section above; the two that were added later:

| Name | Value | Why |
|---|---|---|
| `THEME` | `blossom` | the demo palette; leave empty for an event build |
| `STRIP_THEME` | `booth` | one strip and card design per event (`public/lib/strip.js`) |
| `BOOTH_SKIN` | (empty) | the booth the guest walks into: `classic`, `instant`, `darkroom`, `newsstand`, `khanmak`, `arcade`. Empty keeps the shipped look |
| `BOOTH_PICKER` | (empty) | `1` on a demo build only: shows the booth picker so a visitor can try all six |
| `STRIP_FOOTER` | (empty) | the organiser's own line at the foot of the strip; empty keeps the theme default. Only `booth`, `news`, `khanmak` and `neon` have a slot |

A missing `STRIP_THEME` is not fatal: the app falls back to `booth`. A missing `EVENT_CODE` is fatal:
every guest gets 403.
