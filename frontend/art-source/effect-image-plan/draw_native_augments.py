import argparse
import json
from pathlib import Path

from PIL import Image


BASE = Path(__file__).resolve().parent
ASSETS = BASE.parents[2] / 'frontend/src/assets/pixel/effects'
INK = {
    '#': (24, 46, 73, 255),
    'b': (54, 90, 131, 255),
    'm': (86, 143, 183, 255),
    'c': (134, 203, 237, 255),
    'p': (184, 238, 255, 255),
    'w': (240, 253, 255, 255),
}

NEEDLE = (
    '..b..',
    '.#c#.',
    '.#m#.',
    '#bcb#',
    'cpwpc',
    '.#w#.',
    '.#w#.',
    '.#w#.',
    '.bw#.',
    '.bw#.',
    '.bwb.',
    '.bwb.',
    '.bwb.',
    '.bpb.',
    '..p..',
    '..c..',
)

MIRROR = (
    '..........############..........',
    '......####pppwwwwpppcc####......',
    '....##ccppwwwwppppccccmmcc##....',
    '...#mppwwpppccccppcccmmmmccm#...',
    '..#mccppccmmccpppccmmmmbbmccm#..',
    '..#mcmmmbmmmccccmmmmmbbbbbmmc#..',
    '...##bbb###mmmmmmmmm###bbb###...',
    '.....###...#########...###......',
)

IMPACTS = (
    (
        '...c.........p...',
        '....p...w...w....',
        '......pwwwp......',
        '....ccpmcmpcc....',
    ),
    (
        '.c.............p.',
        '...p.........c...',
        '.....cm...mc.....',
        '..bc....c....cb..',
    ),
    (
        'b...............c',
        '....m.......b....',
        '..b...........b..',
    ),
)


def place(frame, rows, x, y):
    for dy, row in enumerate(rows):
        for dx, color in enumerate(row):
            if color != '.':
                frame.putpixel((x + dx, y + dy), INK[color])


def export(name, frames, duration):
    width, height = frames[0].size
    sheet = Image.new('RGBA', (width * len(frames), height))
    previews = []
    for index, frame in enumerate(frames):
        sheet.paste(frame, (width * index, 0))
        preview = Image.new('RGB', frame.size, '#15232d')
        preview.paste(frame, (0, 0), frame)
        previews.append(preview.resize((width * 8, height * 8), Image.Resampling.NEAREST))
    sheet.save(BASE / 'processed' / f'{name}.png')
    sheet.save(ASSETS / f'{name}.png')
    previews[0].save(BASE / 'previews' / f'{name}.gif', save_all=True,
                     append_images=previews[1:], loop=0, duration=duration, disposal=2)


def register():
    manifest = BASE / 'manifest.json'
    original = manifest.read_text()
    existing = {entry['id'] for entry in json.loads(original)}
    snapshots = json.loads((BASE / 'native-augment-items.json').read_text())
    additions = [entry for entry in snapshots if entry['id'] not in existing]
    if additions:
        entries = json.dumps(additions, ensure_ascii=False, indent=2)[2:-2]
        separator = ',\n' if existing else '\n'
        if manifest.read_text() != original:
            raise SystemExit('manifest.json changed while preparing the new entries. Try again.')
        prefix = original.rstrip().removesuffix(']').rstrip()
        manifest.write_text(prefix + separator + entries + '\n]\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--register', action='store_true')
    args = parser.parse_args()
    if args.register:
        register()
        return
    frames = [Image.new('RGBA', (24, 32)) for _ in range(6)]
    for frame, y in zip(frames, (2, 7, 11, 13)):
        place(frame, NEEDLE, 10, y)
    for frame, spark in zip(frames[3:], IMPACTS):
        place(frame, spark, 4, 26)
    export('304-needle-downpour-pixel-redraw', frames, [100, 100, 100, 80, 80, 90])

    facet = Image.new('RGBA', (32, 16))
    place(facet, MIRROR, 0, 4)
    export('305-concave-mirror-facet', [facet], 400)


if __name__ == '__main__':
    main()
