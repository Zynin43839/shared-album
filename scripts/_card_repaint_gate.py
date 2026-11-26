"""The font repaint must not wake the card tab up before the guest opens it."""
import pathlib

p = pathlib.Path("public/app.js")
s = p.read_text(encoding="utf-8")

s = s.replace(
    "const card = { frame: 'f1', lang: 'th', assets: {}, geo: {} };",
    "const card = { frame: 'f1', lang: 'th', assets: {}, geo: {}, drawn: false };",
    1,
)

old = """// if a face finishes loading after the first paint, repaint once so the canvas
// matches the design's metrics
if (document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener('loadingdone', () => drawCard());
}"""
new = """// if a face finishes loading after the first paint, repaint once so the canvas
// matches the design's metrics. Guarded: a repaint before the guest ever opened
// the tab would fetch the ornaments early, which the tab is built to defer.
if (document.fonts && document.fonts.addEventListener) {
  document.fonts.addEventListener('loadingdone', () => {
    if (card.drawn) drawCard();
  });
}"""
assert old in s, "font listener not found"
s = s.replace(old, new, 1)

old_end = """    paintCard(ctx, tpl, { frame, geo: card.geo[`${tpl.id}@${S}`], S, img: couple });
  } catch {
    paintCard(ctx, tpl, {});
  }
}"""
new_end = """    paintCard(ctx, tpl, { frame, geo: card.geo[`${tpl.id}@${S}`], S, img: couple });
  } catch {
    paintCard(ctx, tpl, {});
  }
  card.drawn = true;
}"""
assert old_end in s, "drawCard tail not found"
s = s.replace(old_end, new_end, 1)

p.write_text(s, encoding="utf-8")
print("repaint is gated:", "if (card.drawn) drawCard();" in s)
