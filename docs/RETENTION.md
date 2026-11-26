# Retention: what happens to the photos after the event

Two different clocks, and only one of them is automatic.
| Clock | What it controls | State |
|---|---|---|
| `UPLOAD_UNTIL = 2026-11-28T23:59:59+07:00` | After this, `/api/upload` answers `410 upload_closed`. Viewing, searching and downloading keep working. | **Active** (deploy var) |
| `EXPIRES_AT = 2026-12-29T23:59:59+07:00` | The album stops answering `/api/config`, `/api/list`, `/api/upload` and `/i/` with `410 expired`. The UI shows a closing message. | **Active** (deploy var) |
| R2 object lifecycle | Deletes the stored bytes. The owner deletes by hand after the album closes. | **Manual, see below** |

So after 29 Dec the album is closed to guests but every original stays in R2
(and in the Drive archive) until someone removes it. `/i/` obeys the same date: a
media URL that was shared outside the album stops serving on 29 Dec even though the
object is still in the bucket.

What the date does not do is erase a copy the guest's browser already holds. Media is
served with `cache-control: public, max-age=31536000, immutable`, so a device that opened
the album before the closing date can still show those photos from its own cache after
`/i/` starts answering 410. Deleting the R2 objects removes the source of truth, not those
local copies; no server-side control can reach a file already saved on a guest's phone.
The privacy page therefore promises deletion from R2 after the closing date, keeps the Drive
archive with the owner so they can delete it themselves, and does not claim to reach copies a
guest saved to their own phone.

## Decision (owner, 2026-11-20)

**R2 is deleted by hand after the album closes; the couple keeps the Google Drive
folder as their archive.** No lifecycle rule is configured, because a rule fires
on upload age and the owner wants one deliberate, checked act instead.

The order that keeps the promise on `privacy.html` ("the files in Cloudflare R2 are
deleted after that date") true:

1. After 29 December 2026 the album answers `410 expired` on its own, so nothing new
   can be added or read through the site.
2. Confirm the Drive archive has caught up: `GET /api/sync?dry=1` with the token must
   report `pending: 0`. If it does not, run `/api/sync?limit=24` until it does.
3. Optional but recommended: `python scripts/album_reset.py` without `--go` writes a
   local copy (about 2 MB at current volume) into `_backup/album_before_purge_<stamp>/`.
4. Delete the media: `python scripts/album_reset.py --go`, or
   `POST /api/purge {"prefix": "m/"}` with `x-purge-token`. Then clear the archive
   markers with `POST /api/purge {"prefix": "synced/"}`.
5. Send the couple the Drive folder link. That folder is theirs; the album Worker is
   not involved in it any more.

## If the answer is "delete N days after upload"

R2 lifecycle rules are the right tool: they delete objects by age without a cron
job and without touching the Worker. The Worker already refuses `/i/` after
`EXPIRES_AT`; the rule removes the bytes as well, so the object cannot be served by
anything else that reaches the bucket.

```bash
# check the syntax for the installed Wrangler first; the sub-command has changed
npx wrangler r2 bucket lifecycle --help

# then, for example, "delete everything under m/ older than 60 days"
npx wrangler r2 bucket lifecycle add shared-album-media --prefix m/ --expire-days 60
```

Two warnings before running it:

- **It is irreversible.** There is no confirmation prompt when the rule fires.
  Make sure the Drive archive has caught up (`/api/sync?dry=1` → `pending: 0`)
  before the first deletion can happen.
- A lifecycle rule deletes by upload age, not by "days after the event". With
  a 60-day rule and the event on 22 Nov, the first photos disappear around
  21 Jan — including photos uploaded in the days before the party.

## If the answer is "keep everything"

Do nothing. R2's free tier holds 10 GB; the projected event volume is ~12.6 GB,
so a paid plan or a cleanup will be needed regardless. See
`docs/CAPACITY-650.md`.