"""Looks at a level the way the game draws it: writes which things lie on which (`under`), and a preview picture.
python3 place_level.py <prototype dir> <level id> <preview.jpg>      needs only Pillow

A thing later in the list is drawn above the earlier ones. B lies on A when B is later and hides at least SHARE of A's picture.
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageChops

PROTO, LEVEL, PREVIEW = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
SHARE = 0.07
W, H = 780, 1688
path = PROTO / 'src/levels' / f'{LEVEL}.json'
level = json.loads(path.read_text())
room = Image.open(PROTO / 'public/assets/rooms' / f"{level['room']}.jpg").convert('RGBA')

placed = []
for thing in level['things']:
    art = Image.open(PROTO / 'public/assets/things' / f"{thing['art']}.png").convert('RGBA')
    art = art.resize((max(1, round(art.width * thing['scale'])), max(1, round(art.height * thing['scale']))), Image.LANCZOS)
    art = art.rotate(-thing['angle'], expand=True, resample=Image.BICUBIC)   # Phaser turns clockwise for a positive angle
    box = (round(thing['x'] - art.width / 2), round(thing['y'] - art.height / 2))
    mask = Image.new('L', (W, H), 0)
    mask.paste(art.getchannel('A').point(lambda a: 255 if a > 60 else 0), box)
    placed.append((art, box, mask))
    room.alpha_composite(art, (max(0, box[0]), max(0, box[1])), (max(0, -box[0]), max(0, -box[1])))

def area(mask):
    return mask.histogram()[255]

for i, thing in enumerate(level['things']):
    own = area(placed[i][2])
    thing['under'] = [j for j in range(i + 1, len(placed)) if area(ImageChops.darker(placed[i][2], placed[j][2])) >= SHARE * own]

lines = ',\n'.join('    ' + json.dumps(thing) for thing in level['things'])
rest = {key: value for key, value in level.items() if key != 'things'}
head = json.dumps({'room': rest.pop('room'), 'name': rest.pop('name')})[1:-1]
tail = ',\n'.join(f'  {json.dumps(key)}: {json.dumps(value)}' for key, value in rest.items())
path.write_text('{\n  ' + head + ',\n  "things": [\n' + lines + '\n  ],\n' + tail + '\n}\n')
json.loads(path.read_text())

room.convert('RGB').crop((0, 380, W, H)).save(PREVIEW, quality=85)
free = [i for i, thing in enumerate(level['things']) if not thing['under']]
print(f"{len(level['things'])} things, {len(free)} free at the start")
for i, thing in enumerate(level['things']):
    print(f"{i:2} {thing['art']:14} under {thing['under']}")
