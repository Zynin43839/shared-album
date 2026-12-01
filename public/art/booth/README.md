# Booth artwork slots

Drop the generated files here and they appear without touching code. Nothing in this
folder is required: a missing file simply does not render, so the app never shows a
broken image.

```
public/art/booth/
  classic/    mark.webp  sample-1.webp  sample-2.webp
  instant/    mark.webp  sample-1.webp  sample-2.webp
  darkroom/   mark.webp  sample-1.webp  sample-2.webp
  newsstand/  mark.webp  sample-1.webp  sample-2.webp
  khanmak/    mark.webp  sample-1.webp  sample-2.webp
  arcade/     mark.webp  sample-1.webp  sample-2.webp
```

## mark.webp — the logo behind the components

Sits inside the booth console, behind the shutter and the two secondary buttons.

| Property | Value |
|---|---|
| Size | 512 × 512 px, square |
| Format | WebP with transparency (PNG also works, rename to `mark.webp` only if you convert) |
| Content | one colour or one light tone, no background plate |
| Safe area | keep the motif inside the middle 80 percent; the edges are cropped |
| Rendered at | about 8 percent opacity, roughly 60 percent of the console width |

Because it is drawn at 8 percent, a detailed illustration turns to mud. A simple
silhouette, monogram or single ornament reads best. The skin sets the colour, so a
white or near-white mark works for the dark booths and a dark mark for the light ones;
supply one file per booth and match its palette.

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
