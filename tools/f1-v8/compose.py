"""Side-by-side current | daylight V8 comparisons (JPEG) from verify-daylight.mjs shots."""
import sys
from pathlib import Path

from PIL import Image, ImageDraw

src = Path(sys.argv[1])
dst = Path(sys.argv[2]) if len(sys.argv) > 2 else src
dst.mkdir(parents=True, exist_ok=True)
count = 0
for cur in sorted(src.glob("*-current.png")):
    new = cur.with_name(cur.name.replace("-current.png", "-daylight.png"))
    if not new.exists():
        continue
    a, b = Image.open(cur).convert("RGB"), Image.open(new).convert("RGB")
    w, h = a.size
    canvas = Image.new("RGB", (w * 2 + 8, h + 40), (24, 24, 24))
    canvas.paste(a, (0, 40))
    canvas.paste(b, (w + 8, 40))
    d = ImageDraw.Draw(canvas)
    stem = cur.name.replace("-current.png", "")
    d.text((12, 12), f"{stem}  current", fill=(235, 235, 235))
    d.text((w + 20, 12), f"{stem}  daylight V8 (flag)", fill=(235, 235, 235))
    canvas.save(dst / f"compare-{stem}.jpg", quality=84)
    b.save(dst / f"{stem}-daylight.jpg", quality=88)
    count += 1
print("compared", count)
if not count:
    sys.exit("no comparison pairs")
