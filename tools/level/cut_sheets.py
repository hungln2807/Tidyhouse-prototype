"""Cuts the things out of the generated sheets (flat magenta background) into separate PNGs with a clean edge.
python3 cut_sheets.py <raw dir> <out dir>      needs only Pillow
"""
import sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
LONGEST = 340          # px of the longest side of a saved thing
SMALL = 4              # the mask is searched at 1/SMALL size
OUTLINE = (74, 48, 36)

def keyed(image):
    """Magenta becomes transparent. How magenta a pixel is: min(r, b) - g."""
    r, g, b = image.convert('RGB').split()
    key = ImageChops.subtract(ImageChops.darker(r, b), g)
    alpha = key.point(lambda k: 255 if k < 50 else 0 if k > 140 else int(255 * (140 - k) / 90))
    solid = alpha.point(lambda a: 255 if a == 255 else 0)
    # A half-transparent edge pixel still carries magenta: paint it in the outline's colour.
    clean = Image.composite(image.convert('RGB'), Image.new('RGB', image.size, OUTLINE), solid)
    clean.putalpha(alpha.filter(ImageFilter.GaussianBlur(0.6)))
    return clean, alpha

def parts(alpha):
    """Boxes of the separate things, in reading order. Near pieces (a pair of socks) count as one thing."""
    w, h = alpha.size[0] // SMALL, alpha.size[1] // SMALL
    small = alpha.resize((w, h), Image.BILINEAR).point(lambda a: 255 if a > 40 else 0).filter(ImageFilter.MaxFilter(9))
    px = small.load()
    seen = [[False] * w for _ in range(h)]
    boxes = []
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0][x0] or not px[x0, y0]:
                continue
            queue = deque([(x0, y0)])
            seen[y0][x0] = True
            box = [x0, y0, x0, y0]
            count = 0
            while queue:
                x, y = queue.popleft()
                count += 1
                box = [min(box[0], x), min(box[1], y), max(box[2], x), max(box[3], y)]
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny]:
                        seen[ny][nx] = True
                        queue.append((nx, ny))
            if count > 300:
                boxes.append([v * SMALL for v in box])
    rows = sorted(boxes, key=lambda b: (b[1] + b[3]) / 2)
    ordered, row = [], []
    for box in rows:
        if row and (box[1] + box[3]) / 2 > max(b[3] for b in row):
            ordered += sorted(row, key=lambda b: b[0])
            row = []
        row.append(box)
    return ordered + sorted(row, key=lambda b: b[0])

for sheet in sorted(RAW.glob('sheet-*.png')):
    kind = sheet.stem.replace('sheet-', '')
    clean, alpha = keyed(Image.open(sheet))
    for i, (x0, y0, x1, y1) in enumerate(parts(alpha), start=1):
        thing = clean.crop((max(0, x0 - 8), max(0, y0 - 8), min(clean.width, x1 + 12), min(clean.height, y1 + 12)))
        thing = thing.crop(thing.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox())
        scale = LONGEST / max(thing.size)
        thing = thing.resize((round(thing.width * scale), round(thing.height * scale)), Image.LANCZOS)
        name = f'{kind}-{i}.png'
        thing.save(OUT / name)
        print(name, thing.size)
