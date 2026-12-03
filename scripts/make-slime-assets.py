"""Makes the room slime parts in src/assets/slime/ from the art in "SLIME PIXEL/".

The source art is drawn on a 128x128 grid (most files are stored 78x larger, 9984 px).
Each part is reduced to 64x64 so the slime fits the room: every 2x2 block keeps its darkest
outline pixel if it has one, else its most common colour, so 2 px outlines survive.
All parts share one canvas, so they stay aligned when stacked.

Run: python3 scripts/make-slime-assets.py   (needs Pillow: pip install pillow)
"""
from collections import Counter
from pathlib import Path
from PIL import Image, ImageChops

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "SLIME PIXEL"
OUT = ROOT / "src/assets/slime"

# output name -> source file (frame number is added: name-1.png, name-2.png)
PARTS = {
    "base-idle": "base/idle_{n}.png",
    "base-hold-front": "base/hold_front{n}.png",
    "base-hold-back": "base/hold_back{n}.png",
    "eye-neutral": "eyes/eye neutral{n}.png",
    "eye-happy": "eyes/eye happy{n}.png",
    "eye-angry": "eyes/eye angry{n}.png",
    "eye-cry": "eyes/eye cry{n}.png",
    "eye-closed": "eyes/eye closed {n}.png",
    "mouth-happy": "mouth/mouth happy{n}.png",
    "mouth-neutral": "mouth/mouth neutral {n}.png",
    "mouth-sad": "mouth/mouth sad{n}.png",
    "gift": "accessories/gift{n}.png",
    "hat": "accessories/hatF{n}.png",
    "bow": "accessories/bow{n}.png",
    "sprout": "accessories/sprout{n}.png",
    "headphone": "accessories/headphone{n}.png",
    "moustache": "accessories/moustache{n}.png",
    "camera": "accessories/camera{n}.png",
    "camera-back": "accessories/camera back {n}.png",
}
SPECIAL = {("gift", 2): "accessories/gift2(1).png"}
# (x, y) shift in output pixels: the closed eyes are drawn higher and further right than the open ones.
SHIFT = {"eye-closed": (-3, 6)}


def to_grid(im: Image.Image) -> Image.Image:
    """Back to the 128 px drawing grid by sampling the centre of each block."""
    if im.width == 128:
        return im
    k = im.width // 128
    small = Image.new("RGBA", (128, 128))
    src, dst = im.load(), small.load()
    for y in range(128):
        for x in range(128):
            dst[x, y] = src[x * k + k // 2, y * k + k // 2]
    return small


def halve(im: Image.Image) -> Image.Image:
    out = Image.new("RGBA", (im.width // 2, im.height // 2))
    src, dst = im.load(), out.load()
    for by in range(out.height):
        for bx in range(out.width):
            cells = [src[bx * 2 + i, by * 2 + j] for j in range(2) for i in range(2)]
            opaque = [c for c in cells if c[3] > 128]
            dark = [c for c in opaque if c[0] + c[1] + c[2] < 200]
            if dark:
                dst[bx, by] = min(dark, key=lambda c: c[0] + c[1] + c[2])
            elif len(opaque) >= 2:
                dst[bx, by] = Counter(opaque).most_common(1)[0][0]
    return out


OUT.mkdir(parents=True, exist_ok=True)
for name, pattern in PARTS.items():
    for n in (1, 2):
        rel = SPECIAL.get((name, n), pattern.format(n=n))
        part = halve(to_grid(Image.open(SRC / rel).convert("RGBA")))
        if name in SHIFT:
            part = ImageChops.offset(part, *SHIFT[name])
        part.save(OUT / f"{name}-{n}.png", optimize=True)
print(len(PARTS) * 2, "parts written to", OUT.relative_to(ROOT))
