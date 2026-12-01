# Booth artwork: spec and prompts

Everything here targets **Gemini image generation ("Nano Banana")** through the Gemini app
on an AI Pro plan. The prompts are in English on purpose: Google's own guide lists English
first for best performance, and Thai prompts waste tokens without improving the picture.

Source for the rules below: Google's Gemini API image-generation documentation,
"Best Practices" and "Aspect ratios and image size" sections.

## Rules that decide whether the output is usable

1. **Be hyper-specific.** "A photo booth" gives a toy. Name the material, the light, the lens,
   the era, the colour in hex. Every prompt below does this.
2. **State the purpose.** The model does better when it knows the image is a background
   behind text, or a logo at 8 percent opacity. Every prompt says what the file is for.
3. **Iterate one change at a time.** Do not re-prompt from scratch. Reply with
   "keep everything, only make the light warmer". Re-rolling the whole prompt loses the parts
   you already liked.
4. **Semantic negatives.** Say what should be there, not what should not. "an empty frame with
   clean paper" beats "no text, no logo".
5. **No lettering in any image.** The app draws the names, dates and footer itself. Text baked
   into the art will fight the live text and cannot be edited per event.
6. **Generate the cover first, then use it as a style reference** for that booth's other four
   files. Nano Banana Pro accepts up to 3 style references; this is what keeps a set coherent.
7. **Aspect ratio is set by the slot, not by the picture.** Use the ratio column below.
   1:3 does not exist, so strips are generated at 9:16 or 1:4 and cropped to 600 × 1800.

## Model and settings

| Slot | Model | Aspect ratio | Size |
|---|---|---|---|
| `cover.webp` | Nano Banana Pro | 3:2 | 2K |
| `mark.webp` | Nano Banana Pro | 1:1 | 2K |
| `divider.webp` | Nano Banana 2.1 | 8:1 (fallback 4:1) | 2K |
| `sample-1/2.webp` | Nano Banana 2.1 | 9:16 (fallback 1:4) | 2K |

All output carries an invisible SynthID watermark. That is fine for web use.

## Global constraints, repeated in every prompt

- No words, no letters, no numbers, no signage text.
- No real, identifiable people. Guests are seen from behind, in silhouette, or cropped at the
  shoulders, which also keeps the sample strips usable as marketing.
- Palette must match the booth exactly. The hex values come from `public/styles.css`.
- Leave the middle of the cover quiet: the app puts a 512 px logo, a 44 px title and a date line
  there, and draws a paper veil over the lower half.

---

# 1. Classic curtain booth

Palette: paper `#fff8f3`, curtains `#e58aa6` to `#c9567c`, ink `#2b2118`, gold `#c9930f`.
Mood: the velvet booth at a 1990s wedding, warm bulbs, brass, red carpet.

**cover.webp**
> An empty classic photo booth interior photographed straight on, medium-wide shot. Deep
> rose-pink velvet curtains gathered on both the left and right edge, framing the shot, with a
> warm cream paper wall in the middle. A bare brass rod holds the curtains at the top. Soft
> tungsten light falls from above like a bare bulb, producing a gentle glow in the upper third
> and a soft falloff toward the bottom. Fine paper grain, no gloss. Delicate gold pinstripe
> detail on the rod. The centre of the frame is calm and empty, because a logo, a title and a
> date will be placed there. Colours: warm cream #fff8f3, rose velvet #e58aa6 to #c9567c,
> brass gold #c9930f, ink brown #2b2118. Editorial wedding photography, 50mm lens, shallow
> depth of field on the curtain edges. Purpose: background art for a wedding photo-booth web
> page. No words, no letters, no signage.

**mark.webp**
> A single ornament designed as a logo: a small velvet curtain pulled to one side with a brass
> ring, drawn as one flat silhouette in warm cream #fff8f3 on a fully transparent background.
> Simple, bold, readable at 40 pixels. Centred with generous margin. Purpose: a watermark that
> sits on a cover and, at 8 percent opacity, behind buttons. No words, no letters, no
> gradients, no shadow.

**divider.webp**
> A thin horizontal ornament: a brass rod with two small velvet swags hanging from it, drawn
> as flat shapes in gold #c9930f and rose #c9567c on a fully transparent background. Wide and
> very short, like a rule that separates two paragraphs. Even weight from end to end, nothing
> in the middle that would compete with text. No words, no letters.

**sample-1.webp**
> A finished photo strip mock-up: four square photographs stacked vertically inside a warm
> cream paper border, shot at a wedding reception. Top photo: two guests laughing, seen from
> behind the shoulder, confetti in the air. Second: hands holding a champagne glass, ring
> visible. Third: a close crop of a rose-pink velvet curtain and a brass hook. Fourth: a pair of
> shoes on a red carpet. Warm tungsten light, soft grain, rose and cream palette. Flat lay
> lighting so the strip looks scanned rather than photographed. Nothing written anywhere.

**sample-2.webp**
> Same photo strip mock-up, second variation, now in the evening: four square photographs
> stacked vertically in a cream paper border. First: silhouettes of guests dancing under warm
> string lights. Second: a close crop of a hand adjusting a bow tie. Third: a table number
> card shot from above with no readable text, just a shape. Fourth: a wide shot of the empty
> velvet booth glowing. Warm amber and rose palette, soft grain. Nothing written anywhere.

---

# 2. Instant print booth

Palette: paper `#f4f1e8`, accent `#d2762a`, ink `#23262b`, gold `#d9a441`.
Mood: a Polaroid on a kitchen table, daylight, matte paper, slight dust.

**cover.webp**
> A stack of blank instant-print photographs scattered on a warm off-white linen surface,
> photographed from directly above, wide shot. The prints are empty white frames with the
> characteristic thick bottom margin, slightly rotated at different angles, overlapping. Soft
> north-facing daylight from the left, real soft shadows under each print, a little paper fibre
> visible. A few dried eucalyptus leaves and a small orange pencil at the edges. The centre of
> the frame is clear linen so a logo and a title can sit there. Colours: linen #f4f1e8, paper
> white #ffffff, orange accent #d2762a, ink #23262b. Product photography, 50mm, f/5.6. Purpose:
> background art for a photo-booth web page. No words, no letters, nothing written on the
> prints.

**mark.webp**
> A logo ornament: a single instant-print photograph seen at a slight angle, with the thick
> lower margin, drawn as one flat silhouette in ink #23262b on a fully transparent background.
> No image inside the frame, just the empty print shape. Bold enough to read at 40 pixels.
> Purpose: a watermark on a cover and behind buttons. No words, no letters.

**divider.webp**
> A thin horizontal ornament: a hand-torn strip of paper with a soft shadow, lying flat, in
> cream #f4f1e8 with an orange #d2762a edge. Very wide and short. Nothing in the middle that
> would compete with text. No words, no letters.

**sample-1.webp**
> A finished instant-print strip mock-up: four square photographs stacked with the thick white
> margins of instant film, slightly rotated as if hand placed on a linen table. Photos: a hand
> holding a sparkler, a close crop of a linen shirt cuff, two guests seen from behind walking
> into daylight, a glass of orange juice on a table. Daylight, soft and neutral, gentle paper
> grain, warm off-white palette. Flat lay lighting so it reads as a scan. Nothing written.

**sample-2.webp**
> Same instant-print strip, second variation, warmer: four square photos with thick white
> margins. Photos: a close crop of an orange ribbon, a pair of hands clasped, a doorway with
> afternoon light, a slice of cake on a paper plate. Warm daylight, orange and cream palette,
> soft shadows, slight dust. Nothing written.

---

# 3. Darkroom booth

Palette: paper `#12100e`, warm metal `#e09a3c`, cream `#f2e9dc`, deep brown `#231f1a`.
Mood: a darkroom lit by a safelight, film canisters, chemical trays, amber glow.

**cover.webp**
> A darkroom interior lit only by an amber safelight, wide shot, very low-key. Rows of film
> negatives hang from a wire across the top, catching the amber light. Below, the edge of a
> stainless developing tray and the neck of a chemical bottle, both soft and out of focus. The
> walls fall into near-black. A warm amber pool of light sits in the upper third; the centre is
> calm and dark so a logo and a title can be placed there. Fine 35mm film grain over the whole
> frame. Colours: near-black #12100e, amber #e09a3c, cream highlight #f2e9dc. Cinematic
> photography, 35mm lens, f/2, deep shadow. Purpose: background art for a photo-booth web page.
> No words, no letters, no numbers on the film edge.

**mark.webp**
> A logo ornament: a 35mm film canister seen end-on with a strip of film curling out, drawn as
> one flat silhouette in amber #e09a3c on a fully transparent background. Bold shapes, readable
> at 40 pixels, centred with margin. Purpose: a watermark on a cover and behind buttons. No
> words, no letters, no sprocket numbers.

**divider.webp**
> A thin horizontal ornament: a strip of 35mm film lying flat, with sprocket holes along the top
> and bottom edges, in amber #e09a3c on a fully transparent background. Wide and very short,
> even weight end to end. No words, no letters, no numbers.

**sample-1.webp**
> A finished photo strip mock-up in darkroom style: four square photographs stacked vertically
> with a thin dark border and sprocket holes down both sides, as if cut from a negative. Photos:
> a face half in shadow lit by amber light, a hand holding a glass, a close crop of film
> canisters, an empty chair in a dark room. Sepia-warm tone, heavy 35mm grain, deep blacks.
> Lighting is flat so the strip reads as a scan. Nothing written.

**sample-2.webp**
> Same darkroom strip, second variation: four square frames with sprocket holes. Photos: red
> safelight glowing on a wall, hands developing a print in a tray, a close crop of a lens, two
> silhouettes in a doorway. Amber and near-black palette, strong grain, high contrast. Nothing
> written.

---

# 4. Newsstand booth

Palette: newsprint `#f3ecdc`, ink `#1b1a17`, stamp red `#9c2b23`, rule `#d6c9ad`.
Mood: a newspaper front page, letterpress, halftone dots, black rules.

**cover.webp**
> A stack of blank broadsheet newspapers on a wooden table, photographed from above at a slight
> angle, wide shot. The paper is warm newsprint with visible fibre, folded edges and a few loose
> sheets. Thin black column rules run across the surface but carry no content. A red rubber
> date stamp sits at the edge, blurred and unreadable. Hard directional daylight from the left
> creates crisp paper shadows. The centre of the page is clean newsprint so a logo and a title
> can sit there. Colours: newsprint #f3ecdc, black #1b1a17, stamp red #9c2b23. Editorial
> photography, 50mm, f/8. Purpose: background art for a photo-booth web page. No words, no
> letters, no headlines.

**mark.webp**
> A logo ornament: a folded newspaper seen in section, with a letterpress roller above it,
> drawn as one flat silhouette in ink #1b1a17 on a fully transparent background. Solid shapes,
> readable at 40 pixels. Purpose: a watermark on a cover and behind buttons. No words, no
> letters.

**divider.webp**
> A thin horizontal ornament: a double newspaper rule, one thick line and one thin line beneath
> it, in ink #1b1a17 on a fully transparent background, with a small red square at each end.
> Very wide and short, even weight. No words, no letters.

**sample-1.webp**
> A finished photo strip mock-up as a newspaper column: four square photographs stacked
> vertically on warm newsprint, each framed by a thin black rule, with narrow blank column space
> between them for captions that are not written. Photos: guests arriving at a doorway, a close
> crop of a printed programme with no readable text, hands clapping, a confetti moment. Halftone
> dot texture, warm newsprint tone, hard flash light like press photography. Nothing written.

**sample-2.webp**
> Same newspaper strip, second variation: four square photos with black rules on newsprint.
> Photos: a close crop of a vintage camera, two guests in silhouette against a bright window, a
> table setting from above, a hand raising a glass. Halftone texture, high contrast black and
> newsprint cream. Nothing written.

---

# 5. Khanmak booth (Thai traditional)

Palette: cream `#fbf1dc`, gold `#c9a34a`, deep gold `#a8742a`, brown ink `#3b2f1d`.
Mood: a Thai engagement ceremony, gold leaf, silk, tiered trays, warm sun.

**cover.webp**
> A Thai khanmak engagement ceremony setting photographed straight on, wide shot. Stacked
> round gold ceremonial trays with banana-leaf and marigold arrangements sit at the lower left
> and right edges, softly out of focus. Behind them a warm cream wall with a delicate gold
> floral stencil border running along the top edge. Late afternoon sun rakes across the wall
> from the right, catching the gold leaf. Rich gold on cream, everything calm in the centre so a
> logo and a title can be placed there. Colours: cream #fbf1dc, gold #c9a34a, deep gold #a8742a,
> brown #3b2f1d. Editorial photography, 50mm, f/4, warm white balance. Purpose: background art
> for a Thai wedding photo-booth web page. No words, no letters, no Thai script.

**mark.webp**
> A logo ornament: a tiered Thai ceremonial tray seen from the side with a lotus bud on top,
> drawn as one flat silhouette in gold #c9a34a on a fully transparent background. Clean, bold,
> readable at 40 pixels, centred with generous margin. Purpose: a watermark on a cover and
> behind buttons. No words, no letters, no Thai script.

**divider.webp**
> A thin horizontal ornament: a gold kanok-style scroll motif, symmetrical, tapering to points
> at both ends, in gold #c9a34a on a fully transparent background. Wide and very short, even
> weight end to end. No words, no letters, no Thai script.

**sample-1.webp**
> A finished photo strip mock-up in Thai ceremonial style: four square photographs stacked
> vertically inside a cream border with a thin double gold rule. Photos: hands exchanging a
> gold ring, a close crop of marigold garlands, two guests seen from behind in silk, a tiered
> tray arrangement from above. Warm afternoon light, gold and cream palette, soft grain. Flat
> lighting so it reads as a scan. Nothing written.

**sample-2.webp**
> Same ceremonial strip, second variation: four square photos with a gold double rule. Photos: a
> close crop of gold leaf detail, a folded silk sash, guests pouring water over hands, a wide
> shot of the ceremonial table. Warm gold and cream palette, gentle shadows. Nothing written.

---

# 6. Arcade booth

Palette: black `#0a0e17`, neon cyan `#33e1ff`, neon pink `#ff4f9a`, panel `#161d2e`.
Mood: a 1980s arcade cabinet, CRT scanlines, glow, chrome.

**cover.webp**
> A dark arcade interior after hours, wide shot, almost entirely black. A single arcade cabinet
> stands at the left edge, its screen casting cyan light onto the floor; a neon pink tube runs
> vertically along the right edge. Faint horizontal CRT scanlines and a soft bloom around the
> neon. Hairline cyan grid on the floor, fading into darkness. The centre of the frame is deep
> black with only a subtle cyan haze, because a logo and a title will sit there. Colours: black
> #0a0e17, cyan #33e1ff, pink #ff4f9a, panel #161d2e. Cinematic photography, 35mm, f/1.8, long
> exposure. Purpose: background art for an event photo-booth web page. No words, no letters, no
> game titles.

**mark.webp**
> A logo ornament: a joystick and two round buttons seen from above, drawn as one flat neon
> cyan #33e1ff silhouette on a fully transparent background, with a thin pink #ff4f9a rim light
> on the edges. Bold, readable at 40 pixels. Purpose: a watermark on a cover and behind buttons.
> No words, no letters.

**divider.webp**
> A thin horizontal ornament: a neon tube bending into a shallow zigzag, glowing cyan #33e1ff
> with a pink #ff4f9a core, on a fully transparent background. Wide and very short, even glow end
> to end. No words, no letters.

**sample-1.webp**
> A finished photo strip mock-up in arcade style: four square photographs stacked vertically
> inside a black border with a thin cyan rule and a pink glow. Photos: a face lit from below by
> a screen, hands on a joystick, two guests laughing in neon light, a close crop of a CRT screen
> with no readable text. Strong cyan and pink lighting, deep blacks, slight scanline texture.
> Flat lighting so it reads as a scan. Nothing written.

**sample-2.webp**
> Same arcade strip, second variation: four square photos with a cyan rule on black. Photos: a
> neon sign tube without letters, a pair of feet on a glowing floor, a close crop of a chrome
> coin slot, two silhouettes in a doorway of pink light. Cyan and pink palette, high contrast.
> Nothing written.

---

## What to send back

Drop each file into `public/art/booth/<skin>/` with these names:

```
cover.webp  mark.webp  divider.webp  sample-1.webp  sample-2.webp
```

The app picks them up with no code change. Until a file exists, the shared artwork shows and
nothing breaks. Convert PNG output to WebP before placing it: `cover` quality 80,
`samples` quality 82, `mark` and `divider` must keep transparency.
