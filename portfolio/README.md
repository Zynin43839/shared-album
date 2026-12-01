# shared-album-case — the portfolio site for The Shared Album

Static HTML, one stylesheet, one progressive-enhancement script. No build step, no
framework, no dependency to upgrade.

| Path | What it is |
|---|---|
| `index.html` | Thai page, the canonical URL |
| `en/index.html` | English page, same blocks and same numbers |
| `assets/css/site.css` | The only stylesheet |
| `assets/js/site.js` | Copy buttons and the year; the page works without it |
| `assets/fonts/` | The two shipped faces (serif for headings, sans for body) |
| `assets/img/shots/` | Five screenshots taken from the running app at 1280x900 |
| `assets/img/og.png` | Social card, cropped from the cover screenshot |
| `vercel.json` | `cleanUrls`, trailing slash, cache headers, one redirect |

## Rules this page follows

1. **One fact, one page.** Numbers live here and nowhere else; the hub links here, the
   product does not restate them.
2. **No invented numbers.** Every figure names its source: the quality gate report, the
   test suites, the uptime probe, git history.
3. **State the limits.** Seven of them, each with the reason.
4. **Repository link appears once**, in the documents block.
5. **Thai and English are separate files** with `hreflang`, `canonical`, and the same
   block counts. They are not word-for-word translations of each other's layout.

## Deploy

The site is its own Vercel project (`shared-album-case`) with the output directory set to
`portfolio/`. The product site (`site/`) is a separate project: this one is the portfolio,
that one is what a client buys.

```powershell
git push origin main        # what normally deploys it
cd portfolio && npx vercel --prod   # manual deploy, same project
```

**This site is the portfolio, not the product.** The sales page lives at
`keepsakestudio.vercel.app` and this page links to it.

**Never link the production event album** (`shared-album.keepsakestudio.workers.dev`) or any
event code from this site: the album belongs to the people in it. A demo deployment, if it
ever exists, is a separate URL and the owner approves it first.

## Updating a number

1. Take the new value from its source (gate report, test run, probe output).
2. Change it in **both** pages; the two files carry the same numbers in the same order.
3. Run the gate:

```powershell
python -m http.server 8099 --directory portfolio
node scripts/case_site_test.mjs
```

The gate checks local references, image loading, 390px overflow, the 17px type floor,
TH/EN block parity, and that the repository URL appears exactly once per page.
