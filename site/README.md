# site — the Keepsake Studio sales page

The page a client sees when they are deciding whether to buy. It is not the portfolio
and not the app.

| Path | What it is |
|---|---|
| `index.html` | The sales page: configurator, packages, occasions, feature status, FAQ |
| `assets/css/organizers.css` | The only stylesheet |
| `assets/js/organizers.js` | The live strip configurator and the quote panel |
| `assets/js/strip.js` | Copy of `public/lib/strip.js`; the gate fails if the two differ |
| `assets/img/demo/` | Four photographs the configurator draws into the sample strip |
| `vercel.json` | `cleanUrls`, cache headers, and `/organizers` redirecting to `/` |

## Why it is separate from the portfolio

The product is what a client buys, so it must be transferable: no personal name in the
copy, in the pages or in the URL. The portfolio belongs to the person who built it and
stays with them.

| Site | Address | Owner |
|---|---|---|
| product | `keepsakestudio.vercel.app` | the buyer, once sold |
| portfolio | `shared-album-case.vercel.app` | the author |

## Deploy

```powershell
git push origin main          # the project builds from this folder
cd site && npx vercel --prod  # manual deploy
```

## Check it

```powershell
python -m http.server 8100 --directory site
```

Then open `http://127.0.0.1:8100/` and confirm: the configurator renders, each of the three
occasion chips changes the heading and the sample values, and the download produces a
600x1800 PNG.
