# Booth artwork slots

Drop the generated files here and they appear without touching code. Nothing in this
folder is required: a missing file simply does not render, so the app never shows a
broken image.

```
public/art/booth/
  classic/    cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
  instant/    cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
  darkroom/   cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
  newsstand/  cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
  khanmak/    cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
  arcade/     cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
```

## cover.webp — the artwork behind the whole cover

The large visual at the top of the event page: the emblem, the title, the date and the
thanks line sit on top of it. It is the first thing a guest sees, so it carries the
booth's identity more than any other image.

| Property | Value |
|---|---|
| Size | 1200 × 900 px or larger, landscape |
| Format | WebP at quality 80, or JPEG |
| Content | art in that booth's palette, with quiet space in the middle where the emblem and title sit |
| Veil | the app draws a paper-coloured veil over it, strongest at the bottom, so keep contrast in the upper third |

If the file is missing, the shared demo wash shows instead, so nothing breaks.

## mark.webp — the logo on the cover and behind the console

Sits inside the booth console, behind the shutter and the two secondary buttons.

| Property | Value |
|---|---|
| Size | 512 × 512 px, square |
| Format | WebP with transparency (PNG also works, rename to `mark.webp` only if you convert) |
| Placement | centred on the cover, and drawn faintly behind the console controls |
| Content | one colour or one light tone, no background plate |
| Safe area | keep the motif inside the middle 80 percent; the edges are cropped |
| Rendered at | about 8 percent opacity, roughly 60 percent of the console width |

Because it is drawn at 8 percent, a detailed illustration turns to mud. A simple
silhouette, monogram or single ornament reads best. The skin sets the colour, so a
white or near-white mark works for the dark booths and a dark mark for the light ones;
supply one file per booth and match its palette.

## divider.webp — the small ornament under the thanks line

| Property | Value |
|---|---|
| Size | 720 × 118 px, or the same ratio at twice the size |
| Format | WebP with transparency |
| Content | a thin horizontal ornament in the booth's palette |

Missing file falls back to the shared ornament.

## sample-1.webp and sample-2.webp — what each booth produces

Shown on the product page, in the block where a client picks a booth.

| Property | Value |
|---|---|
| Size | 600 × 1800 px, the exact strip size the app downloads |
| Format | WebP at quality 82, or JPEG |
| Content | a finished strip in that booth's style, 4 photos, the header and the footer in place |
| Colour | must match the booth: the classic booth shows the velvet palette, the arcade booth shows neon |

`sample-2` is optional but two samples read better than one, because a client can see
that the layout holds with different photos.

## Adding a seventh booth

1. Add the skin block in `public/styles.css` (`[data-booth="name"]` and its console rules).
2. Add the name to `SKINS` in `public/app.js` and to the worker's `BOOTH_SKIN` comment.
3. Create `public/art/booth/<name>/` and drop the three files.

No other code changes.
