# python3 -I tools/llmemorylane/v2/photo.py <image> <id> [l t r b crop fractions] [--out dir]
# Writes <id>.webp (<= 1280 wide) and <id>-640.webp to static/llmemorylane/photos/ (or --out), EXIF stripped,
# and prints the w/h values for the photo record.
import sys, os
from PIL import Image, ImageOps
args = sys.argv[1:]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../static/llmemorylane/photos")
if "--out" in args: i = args.index("--out"); out = args[i + 1]; del args[i:i + 2]
src, pid, crop = args[0], args[1], args[2:6]
im = ImageOps.exif_transpose(Image.open(src))
if im.mode != "RGB":
    bg = Image.new("RGB", im.size, "white")
    if im.mode in ("RGBA", "LA", "P"): im = im.convert("RGBA"); bg.paste(im, mask=im.split()[-1]); im = bg
    else: im = im.convert("RGB")
if crop:
    l, t, r, b = map(float, crop); W, H = im.size
    im = im.crop((int(l * W), int(t * H), int(r * W), int(b * H)))
for w, name, cap in ((1280, f"{pid}.webp", 180_000), (640, f"{pid}-640.webp", 70_000)):
    x = im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    q = 78
    while True:  # EXIF is not passed on, so it is stripped
        p = os.path.join(out, name); x.save(p, "WEBP", quality=q, method=6)
        if os.path.getsize(p) <= cap or q <= 50: break
        q -= 4
    print(f'{name}: "{"w_1280" if w == 1280 else "w"}": {x.width}, "{"h_1280" if w == 1280 else "h"}": {x.height}, quality {q}, {os.path.getsize(p) // 1024} KB')
