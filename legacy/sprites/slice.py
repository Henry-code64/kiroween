import sys, json
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
W, H = im.size
px = im.load()

def fg(r, g, b):
    # beige bg / grey grid: b <= g. Pet: purple (b > g), green eyes (g >> r), dark outline.
    return b - g > 8 or g - r > 25 or max(r, g, b) < 90

mask = [[fg(*px[x, y]) and not (x < 140 and 470 <= y < 495) for x in range(W)] for y in range(H)]  # drop JUMPING heading
# y bands per row (excludes headings and labels)
bands = {'walk': (40, 225), 'sprint': (275, 440), 'jump': (465, 672), 'drag': (760, 970)}

def frames(y0, y1):
    cols = [sum(mask[y][x] for y in range(y0, y1)) > 2 for x in range(W)]
    runs, x = [], 0
    while x < W:
        if cols[x]:
            s = x
            gap = 0
            while x < W and gap < 4:
                gap = 0 if cols[x] else gap + 1
                x += 1
            if x - gap - s > 20: runs.append((s, x - gap))
        x += 1
    res = []
    for a, b in runs:
        ys = [y for y in range(y0, y1) if any(mask[y][a:b])]
        res.append((a, ys[0], b, ys[-1] + 1))
    return res

anims = {k: frames(*v) for k, v in bands.items()}
# one atlas row per animation, uniform bottom-centred cells
pad = 2
meta, rows, ay = {}, [], 0
for k, boxes in anims.items():
    cw = max(b[2] - b[0] for b in boxes) + pad * 2
    ch = max(b[3] - b[1] for b in boxes) + pad * 2
    meta[k] = {'y': ay, 'w': cw, 'h': ch, 'n': len(boxes)}
    rows.append((k, boxes, cw, ch, ay))
    ay += ch
atlas = Image.new('RGBA', (max(m['w'] * m['n'] for m in meta.values()), ay), (0, 0, 0, 0))
for k, boxes, cw, ch, oy in rows:
    for i, (a, t, b, btm) in enumerate(boxes):
        crop = im.crop((a, t, b, btm)).convert('RGBA')
        for yy in range(max(t, 465), min(btm, 495)):  # JUMPING heading only
            for xx in range(a, min(b, 140)): crop.putpixel((xx - a, yy - t), (0, 0, 0, 0))
        cp = crop.load()
        cw_, ch_ = crop.size
        # fg mask, dilated 2px so small outline gaps cannot leak the flood into the pale face
        m = Image.new('L', crop.size, 0)
        for yy in range(ch_):
            for xx in range(cw_):
                if mask[t + yy][a + xx]: m.putpixel((xx, yy), 255)
        wall = m.filter(ImageFilter.MaxFilter(5)).load()
        stack = [(xx, yy) for xx in range(cw_) for yy in (0, ch_ - 1)] + [(xx, yy) for yy in range(ch_) for xx in (0, cw_ - 1)]
        out_ = set()
        while stack:
            q = stack.pop()
            if q in out_ or not (0 <= q[0] < cw_ and 0 <= q[1] < ch_) or wall[q]: continue
            out_.add(q)
            stack += [(q[0] + 1, q[1]), (q[0] - 1, q[1]), (q[0], q[1] + 1), (q[0], q[1] - 1)]
        near = Image.new('L', crop.size, 0)
        for q in out_: near.putpixel(q, 255)
        near = near.filter(ImageFilter.MaxFilter(5)).load()
        mp = m.load()
        for yy in range(ch_):
            for xx in range(cw_):
                # outside, or bg-coloured halo next to outside -> transparent
                if (xx, yy) in out_ or (near[xx, yy] and not mp[xx, yy]): cp[xx, yy] = (0, 0, 0, 0)
        atlas.paste(crop, (i * cw + (cw - (b - a)) // 2, oy + ch - pad - (btm - t)))
atlas.save(out)
print(json.dumps(meta))
print({k: v for k, v in anims.items()}, file=sys.stderr)
