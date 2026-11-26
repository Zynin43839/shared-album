# Drive archive: why the token dies and how to renew it

The archive pushes every object in R2 into the couple's Google Drive folder
(`Wedding-14.02.27`) from the Worker's cron. It authenticates with a **refresh
token** stored as a Worker secret.

## The problem

While the OAuth app is in **Testing**, Google expires refresh tokens after
**7 days**. The first token was issued 2026-11-16 and would have died around
**2026-11-23**, one day after the event, in the middle of the archive run. The
run does not crash loudly; it just stops moving files.

**Status 2026-11-21: re-authorised.** `scripts/drive_setup.py` ran against the
existing client JSON, the consent flow returned a new refresh token (len 127), and
`/api/sync?diag=1` answers `200 gotAccessToken: true`. `/api/sync?dry=1` reports
`pending: 0`. If the app is still in **Testing**, this token dies around
**2026-11-28**, which covers the event but may not cover a long archive run;
publishing the app is still the durable fix.

## Fix it in two steps

### 1. Publish the OAuth app (one time, ~1 minute)

Google Cloud Console → **APIs & Services → OAuth consent screen** → *Publishing
status* → **Publish app**.

`drive.file` is not a sensitive scope, so no verification review is needed; the
app can stay "In production" unverified. Do not switch it back to Testing.

### 2. Issue a fresh refresh token (~2 minutes)

The client JSON is the file Google lets you download when you created the OAuth
client (`client_secret_….apps.googleusercontent.com.json`).

```bash
python scripts/drive_setup.py --client-json "%USERPROFILE%\Downloads\client_secret_XXXX.json"
```

What it does: reads `client_id` / `client_secret`, pushes them as Worker
secrets, opens the consent screen in a browser on port 8765, captures the
callback automatically, exchanges the code, and pushes
`GOOGLE_REFRESH_TOKEN`.

Why the loopback server: an earlier manual attempt pasted an **authorization
code** (`4/0A…`, length 73) where a **refresh token** (`1//0…`, length 103) was
expected. Google answers that mistake with a bare `invalid_grant` and nothing
else. Letting the script capture the callback removes that class of error.

### 3. Prove it works

```bash
curl -s "https://shared-album.shared-album.workers.dev/api/sync?diag=1" \
  -H "x-sync-token: $SYNC_TOKEN"
```

Expect `hasAccessToken: true` and a token age of a few seconds. Then run one
batch without touching Drive:

```bash
curl -s "https://shared-album.shared-album.workers.dev/api/sync?dry=1" -H "x-sync-token: $SYNC_TOKEN"
```

`pending` tells you how many objects are still waiting. `scripts/drive_sync.py`
loops real batches and prints objects/minute and an ETA.

## Symptoms → cause
| Symptom | Cause |
|---|---|
| `invalid_grant` immediately after setup | an authorization code was pasted instead of a refresh token, or the app is still in Testing and the token already expired |
| archive stops after a week | Testing mode, 7-day refresh-token expiry — publish the app |
| `pending` never reaches 0 | cron not running, or `SYNC_BATCH` larger than the 50-fetch ceiling (25 files per run is the ceiling, measured) |
| two copies of the same file in Drive | two runs overlapped; never set the cron interval shorter than one run (~21 s for 24 files, measured) |

## Timing, measured

- 24 files per run (2 fetches each = the 50-subrequest ceiling; the code caps at 24).
- **Measured 2026-11-19 on the live album, full batch**: 24 originals / **9.6 MB** in
  **20.4 s** = **0.85 s per file** with concurrency 4, 0 failures (a 24-file run
  therefore fits easily inside the 15-minute cron interval).
- The older figure of 3.3 s per file came from a 12-object run with a warm token;
  it overstates the cost and is superseded by the number above.
- Queue state that day: `pending 0`, `marked 33`, `scanned 31` — the album was
  fully archived at the time of the check.
- 27,200 objects would be ~24.6 h of *continuous* pushing; the cron gate (24 files
  per 15 min = 2,304/day) is the real limit, so 13,600 objects take **~5.9 days**
  after the event.
- **Throttling is proven, not assumed**: `scripts/drive_mock.py` answers every PUT
  with `503 backendError`. The worker pushed 0, recorded 3 failures in
  `state/last-failed.json`, wrote **no** `synced/` markers; once the mock accepted,
  the next run pushed 3/3 and the queue drained to 0. Run it with
  `python scripts/sync_throttle_test.py` (local dev on :8789, isolated R2 state).