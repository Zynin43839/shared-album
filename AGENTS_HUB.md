# AGENTS_HUB — Shared Album

Guest photo album for a wedding: guests scan a QR code, shoot on their phone, photos are
compressed on-device and uploaded to Cloudflare R2. Everyone at the event sees the whole
album; the couple can export a ZIP and later push everything to their Google Photos.

**Stack:** Cloudflare Workers + R2 + static assets. **No database.** Vanilla JS front end.

| Status | Value |
|---|---|
| Runs locally | yes (`npm run dev`) |
| Deployed | **yes** — https://shared-album.keepsakestudio.workers.dev (version c0d7a155, 27 Nov 2026, deployed by Workers Builds on push to `production`) |
| Source | https://github.com/Zynin43839/shared-album (public) |
| Tested on a real phone | **no** — never done; this fork and the work behind it were tested in simulated browser profiles only |
| Last verified test run | 2026-11-26: unit 30/30, UI 22/22, security 5/5 suites (42 cases), device matrix 11/11, fonts 9/9, text-200 6/6 (local workerd) |
| BA/SA documentation set | 25 Thai + 25 English + 50 PDFs (rebuilt 2026-11-26), `python scripts/qa_docs.py` PASS |
| Portfolio package | 2-page briefs TH/EN, 10-slide deck, UAT run book TH/EN (2026-11-26), `python scripts/qa_portfolio.py` PASS |
| Quality gate | `python scripts/qa_gate.py` → PASS 38/38 (2026-11-26) |
| Cost at 300 guests | < 1 THB / month |

Gate note: `.qa/checklist.json` follows the shared runner's schema (`commands` + `docs`). The previous
`gates` key was silently ignored, so the "gate" had been reporting PASS with zero checks; fixed
2026-11-25. `scripts/qa_gate.py` runs the runner in UTF-8 mode because the runner decodes child output
with the Windows locale codec and crashes on Thai log lines.

---

## Folder map

| Path | What belongs here |
|---|---|
| `src/worker.js` | The only backend. Upload, list, media proxy, auth, expiry |
| `public/` | Everything the browser downloads (HTML, CSS, JS, favicon) |
| `public/app.js` | The browser shell: name gate, upload queue, recorder, boot |
| `public/lib/` | One screen per module: `core.js` (shared state), `album.js`, `card.js`, `photo.js`, `names.js`, `icons.js`, `textsize.js`, `card-data.js`. `sw.js` precaches every one |
| `site/` | The case-study site (`oranut-keepsake`): static TH + EN pages, its own Vercel project rooted here. Not served by the Worker |

**Deploy rule (30 Nov 2026):** production ships from the pipeline (merge to `production` -> Workers
Build). A manual `wrangler deploy -c wrangler.prod.toml` is an exception that must be run from a
`production` checkout whose HEAD equals `origin/production`, and the report must name the branch, commit
SHA, worker version and what was verified. `keepsake-studio` is deployed by hand on purpose.

**Portfolio hard rule (owner, 28 Nov 2026):** never publish the live event URL
(`shared-album.keepsakestudio.workers.dev`) or any event code on a portfolio surface. The album
belongs to the people in it. Use a separate demo deployment only, and ask the owner before
adding any external link to a portfolio page.
| `public/art/` | Shipped floral artwork (WebP, 56 KB total) |
| `public/art/cards/` | The six thank-you-card ornaments (SVG) + the couple illustration. Rebuild with `node scripts/build_card_assets.mjs` |
| `scripts/` | Test suites and one-off tools. Never referenced by the app at runtime |
| `docs/` | Design spec, deploy guide, evidence log, test cases, art prompts |
| `docs/00-case-study` … `docs/06-delivery` | The 25-document BA/SA set (D-00 to D-24), Thai source of record |
| `docs/en/` | English mirror of all 25 documents |
| `docs/portfolio/` | Application package: two-page briefs (TH/EN) and the UAT run book (TH/EN) |
| `docs/DOCUMENT-PLAN.md` | Central register: statuses, canonical IDs, evidence baseline |
| `output/pdf/` | PDF exports (25 Thai + 25 English, built by `scripts/build_docs_pdf.py`) |
| `output/pdf/portfolio/` | Brief PDFs (`BRIEF-TH.pdf`, `BRIEF-EN.pdf`) |
| `output/presentation/` | Portfolio deck (`shared-album-portfolio.pptx`) and its diagram assets |
| `docs/postman/` | Postman collection + environment for the API |
| `docs/art/source/` | Original AI-generated PNG/JPG (never shipped) |
| `docs/screenshots/` | Delivery screenshots. `screenshots/test/` is written by `ui_test.mjs` |
| root | Only this file, `SESSION_HANDOFF.md`, `README.md`, `package.json`, `wrangler.toml` |

---

## Commands

```bash
npm install
npm run dev                    # http://127.0.0.1:8787/?e=demo-code

npm run test:smoke             # API contract (needs dev running)
npm run test:zip               # ZIP writer + python zipfile check
npm run test:prep              # real 3200x2400 photo -> measures compression
npm run test:ui                # Playwright end-to-end, 22 checks
npm run test:load              # 40 guests x 3 photos burst
npm run test:thai              # mojibake scan
npm run test:unit              # pure logic unit tests (node --test, 15 checks)
npm run test:scenarios         # S/M/L scale + edge cases against a live host
npm run test:stability         # edge-case probes (Range, cursor, collisions)
npm run test:rec               # in-page video recorder (Chromium fake camera, 6 checks)
npm run test:frames            # single-photo download: plain vs framed vs ZIP (4 checks)
npm run test:prod              # production contract suite (BASE_URL env, 31 cases)
npm run test:card              # thank-you cards: 6 frames, 6 blessings, 20 checks

node scripts/build_card_assets.mjs   # rebuild public/art/cards from docs/screenshots/cards/src
BASE_URL=... EVENT_CODE=... node scripts/card_shots.mjs  # render the six cards in the real browser

python scripts/make_qr.py      # rebuild docs/qr (4 print designs + SVG, QR verified)
python scripts/capacity_test.py --base <url> --mode upload|view --concurrency 3 10 25
                                 # load / rate-limit test (see docs/LOAD-TEST.md)
python scripts/stability_test.py --base <url>
                                 # edge-case probes (see docs/STABILITY.md)
python scripts/seed_demo_art.py --base <url> [--wipe --remote] [--manifest _backup/x.md]
                                 # seed RAG-Diary artwork; --wipe writes a manifest first
python scripts/purge.py --base <url> --token <SYNC_TOKEN> --prefix m/sc
                                 # bulk delete via POST /api/purge: 900 objects per
                                 # request, 0 CLI processes (Bulk Operation Law)
python scripts/clean_album.py --list             # what is in the live album
python scripts/clean_album.py --guest TEST --dry-run  # plan only, deletes nothing
python scripts/clean_album.py --guest TEST       # delete test uploads
python scripts/clean_album.py --all --yes       # wipe the album before the event
    # engine is picked automatically: >20 keys + R2 token -> boto3 bulk (~2 s),
    # otherwise direct wrangler (~2.4 s/key, capped at 2 workers by BulkGuard).
    # --engine bulk|wrangler forces one; --local targets the Miniflare store.
    # Needs shared-album/.venv for the bulk path: .venv/Scripts/python.exe
node scripts/overflow_probe.mjs                  # horizontal-overflow check at 360px

BASE_URL=https://<host> EVENT_CODE=<code> npm run test:ui:prod   # browser e2e on the deployed host

npm run demo                   # seed 9 demo photos
npm run shot -- docs/screenshots/live.png "http://127.0.0.1:8787/?e=demo-code" shoot
python scripts/optimize_art.py # rebuild public/art from docs/art/source
npm run deploy                 # wrangler deploy (needs Cloudflare login)
python scripts/build_docs_pdf.py        # rebuild 25 Thai PDFs into output/pdf
python scripts/build_docs_pdf.py --en   # rebuild 25 English PDFs into output/pdf/en
python scripts/qa_docs.py               # doc-set gate: files, links, IDs, PDFs (RESULT: PASS)
python scripts/build_brief_pdf.py       # 2-page briefs -> output/pdf/portfolio
python scripts/build_portfolio_assets.py  # deck diagram PNG (needs mmdc + Chrome)
python scripts/build_portfolio_deck.py    # 10-slide deck -> output/presentation
python scripts/qa_portfolio.py           # portfolio gate: deck, briefs, metadata (RESULT: PASS)
python scripts/qa_gate.py                # one verdict: the whole .qa/checklist.json (dev on 8787)
node scripts/fonts_test.mjs             # self-hosted fonts: 3 families, no Google request
node scripts/text_200_test.mjs          # WCAG 1.4.4: text at 200%, three tabs
python scripts/auth_abuse_test.py       # failed secret attempts are throttled (needs AUTH_BLOCK_S)
python scripts/r2_pagination_test.py    # R2 pages, stale cursor, conditional write
python scripts/do_concurrency_test.py   # DO counters under concurrency / restart
python scripts/guest_quota_release_test.py  # failed writes do not consume the guest quota
node scripts/queue_multitab_test.mjs    # IndexedDB across two tabs and a reload
python scripts/security_scan.py         # secrets, npm audit, headers
```

Local state lives in `.wrangler/`. Delete that folder to wipe the album.

---

## Read these before changing anything

| File | Why |
|---|---|
| `SESSION_HANDOFF.md` | Decisions and their reasons, current state, what is left |
| `docs/DESIGN.md` | Colour tokens, type scale, stamp component, hard do-nots |
| `docs/EVIDENCE.md` | Every verified limit/price with its source — do not re-guess these |
| `docs/DEPLOY.md` | Production steps, R2 custom domain, CORS, lifecycle |
| `docs/art/PROMPTS.md` | The exact prompts used for the floral art |

---

## Rules for this project

1. **No database unless the owner explicitly asks.** The gallery is built from `R2.list()`.
   A DB was designed (D1 + `sheet_no`) but deliberately not built — see handoff.
2. **Never delete R2 objects while the album is live.** The site reads images only from R2;
   Google Photos cannot serve them (no share API, daily API quota).
3. **Never put photos in a database.** D1 caps a row/blob at 2 MB; images are 1–4 MB.
4. **Do not slice artwork out of the invitation card** — *one recorded exception: the couple
   illustration in `public/art/cards/couple.webp`* (owner-approved 2026-11-17 for the thank-you
   card only; see handoff D59). Everything else uses `docs/art/PROMPTS.md`.
5. **`--gold` is for hairlines only, `--green` is display-size only.** Both fail WCAG AA as body text.
6. **Editing an existing file means editing it in place**, never regenerating it.
7. **Test with `npm run test:ui` after any CSS/HTML/JS change.** It catches things the eye misses.
8. **Bulk deletes go through `POST /api/purge`, never a CLI-per-object loop** (Bulk Operation
   Law). `BUCKET.delete([...keys])` handles 900 keys per request; `scripts/purge.py` is the
   caller. A loop of `npx wrangler r2 object delete` is a design error, not a tuning problem.
9. **Root cause before editing** — the global IRON RULE applies here with no exception: name the
   false premise, reproduce the defect, fix the shared rule, prove it on every affected item. If
   the cause is not established, stop and report what is missing instead of editing.
