"""Place the new set and refresh the README table."""
import pathlib
import shutil

SRC = pathlib.Path("docs/screenshots/errors")
DST = SRC / "2026-11-19"

NEW = {
    "1-wrong-code.png": "01-bad-link.png",
    "2-no-code.png": "02-no-link.png",
    "3-name-required.png": "03-name-required.png",
    "4-heic-refused.png": "04-heic-refused.png",
    "5-mov-refused.png": "05-mov-refused.png",
    "6-search-empty.png": "06-search-empty.png",
    "7-album-load-failed.png": "07-album-load-failed.png",
}
for old, new in NEW.items():
    src = SRC / old
    if src.exists():
        shutil.move(str(src), str(DST / new))
        print("moved", old, "->", new)

stale = DST / "07-offline.png"
if stale.exists():
    stale.unlink()
    print("removed the old 07-offline (offline works from cache, no error to show)")

readme = SRC / "README.md"
t = readme.read_text(encoding="utf-8")
t = t.replace("| 07-offline | warm visit, then offline reload (service worker shell) |",
              "| 07-album-load-failed | `/api/list` aborted: \"โหลดอัลบั้มไม่สำเร็จ ลองอีกครั้ง\" |")
if "offline works from cache" not in t:
    t = t.rstrip() + (
        "\n\nOffline is not an error state: with a warm service worker the shell and the\n"
        "album open from cache, so there is no failure screen to photograph.\n"
    )
readme.write_text(t + "\n", encoding="utf-8")
print("files:", sorted(p.name for p in DST.glob("*.png")))
