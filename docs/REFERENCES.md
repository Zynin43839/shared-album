# REFERENCE LIBRARY — repos to pull from, not to vendor

Verified through the GitHub API on 2026-11-19 (stars / last push / licence).
**Do not copy these into this repository.** It is public, and several of them are
hundreds of megabytes. Clone them next to the project (see the script at the end)
and read only the part you need.

---

## 1. Frontend fundamentals
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `microsoft/Web-Dev-For-Beginners` | 97,137 | MIT | 24-lesson HTML/CSS/JS course |
| `TheOdinProject/curriculum` | 13,262 | NOASSERTION | project-first full-stack curriculum |
| `mdn/content` | 11,159 | NOASSERTION | the source of MDN — real API behaviour |
| `airbnb/javascript` | 148,006 | MIT | JS style rules that prevent whole bug classes |
| `h5bp/html5-boilerplate` | 57,691 | MIT | baseline `<head>`, cache headers, a11y defaults |

## 2. Backend / API
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `goldbergyoni/nodebestpractices` | 105,748 | CC-BY-SA-4.0 | server practices, error handling, security |
| `google/eng-practices` | 23,276 | NOASSERTION | how to review and design changes |
| `Cloudflare/workers-sdk` | 4,735 | Apache-2.0 | Wrangler itself — the tool this project deploys with |
| `cloudflare/cloudflare-docs` | 5,494 | CC-BY-4.0 | Workers / R2 / D1 reference |
| `pocketbase/pocketbase` | 61,582 | MIT | a whole backend in one file; read the design |

## 3. Database (for other projects — this album has no DB by design, D2)
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `sqlite/sqlite` | 11,046 | NOASSERTION | the relational fundamentals, small enough to reason about |
| `postgres/postgres` | 22,870 | NOASSERTION | real SQL semantics, indexes, transactions |
| `redis/redis` | 77,503 | NOASSERTION | cache / key-value patterns |
| `mongodb/mongo` | 28,688 | NOASSERTION | document modelling |
| `supabase/supabase` | 115,119 | Apache-2.0 | Postgres + auth + storage as one stack |

## 4. System design thinking
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `donnemartin/system-design-primer` | **378,429** | NOASSERTION | the mental model for scale, cache, quota |
| `binhnguyennus/awesome-scalability` | 75,873 | MIT | scalability patterns with links |

## 5. Security
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `OWASP/ASVS` | 3,803 | CC-BY-SA-4.0 | verification standard (what "secure" means) |
| `OWASP/wstg` | 10,307 | CC-BY-SA-4.0 | per-feature test guide — start at file upload |

## 6. QA / automation
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `microsoft/playwright` | 100,542 | Apache-2.0 | `docs/` = locator strategy, auto-wait, trace |
| `goldbergyoni/javascript-testing-best-practices` | 24,615 | MIT | test pyramid, AAA, flaky-test hygiene |
| `kentcdodds/testing-workshop` | 1,355 | none | exercises for the basics |

## 7. Load, performance, accessibility
| Repo | ★ | Licence | Take |
|---|---|---|---|
| `k6io/k6` | 32,353 | AGPL-3.0 | scripted load tests in JS |
| `artilleryio/artillery` | 9,120 | MPL-2.0 | alternative load testing |
| `googlechrome/lighthouse` | 31,157 | Apache-2.0 | perf / a11y / best-practice scores |
| `dequelabs/axe-core` | 7,855 | MPL-2.0 | automated accessibility (already a dev dep here) |
| `web-platform-tests/wpt` | 6,318 | NOASSERTION | browser conformance reference |

---

## How to pull them (one at a time, shallow)

```powershell
$refs = "C:\Users\TEEREDCOM\Desktop\Work\_refs"
New-Item -ItemType Directory -Force -Path $refs | Out-Null
git clone --depth 1 https://github.com/microsoft/playwright.git "$refs\playwright"
```

Notes that matter:

- `--depth 1` keeps the download to the current tree. `postgres`, `redis`, `mongo`
  and `sqlite` are still large (hundreds of MB each); pull them only when you are
  actually going to read that database.
- `NOASSERTION` means GitHub could not classify the licence automatically. Read
  the `LICENSE` file before copying code out of those repos.
- Two entries carry no licence (`kentcdodds/testing-workshop`,
  `brandonhimpfen/awesome-test-automation`): read them, do not copy from them.
- `playwright-community/awesome-playwright` returns 404 — it no longer exists.

## Which three to read first for this project

1. `system-design-primer` — explains the request/quota arithmetic that broke here.
2. `microsoft/playwright` `docs/` — why the tests were flaky and how to stop it.
3. `OWASP/ASVS` + `wstg` — the checklist for `/api/upload`.