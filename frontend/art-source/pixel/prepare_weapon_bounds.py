"""Extract the player weapon hit rectangles from the installed pixel sprites."""

import json
from pathlib import Path

from PIL import Image


SRC = Path(__file__).resolve().parents[2] / 'src'
PIXEL = SRC / 'assets/pixel'

WEAPONS = {
    'sabre': ('sabre.png', 1, 0, 31),
    'hammer': ('effects/55-rps-weapons.png', 2, 0, 22),
    'greatsword': ('effects/55-rps-weapons.png', 2, 1, 28),
    'holySword': ('effects/87-holy-light-sword.png', 1, 0, 29),
    'rearWing': ('effects/91-rear-guard-wing.png', 1, 0, 26),
    'nunchuck': ('effects/86-nunchuck-blade.png', 1, 0, 25),
    'shuriken': ('effects/85-shuriken-blade.png', 1, 0, None),
    'shieldSatellite': ('effects/92-shield-satellite.png', 1, 0, None),
    'spaceShield': ('effects/33-space-defense-shield.png', 1, 0, None),
    'boomerang': ('weapons/313-teal-glass-boomerang.png', 1, 0, 50),
}


def rectangles(alpha, start, end):
    result, previous = [], {}
    for y in range(start, end):
        current, left = {}, None
        for x in range(alpha.width + 1):
            if x < alpha.width and alpha.getpixel((x, y)):
                if left is None:
                    left = x
            elif left is not None:
                run = (left, x)
                rectangle = previous.get(run)
                if rectangle is None:
                    rectangle = [left, y, x, y + 1]
                    result.append(rectangle)
                else:
                    rectangle[3] = y + 1
                current[run] = rectangle
                left = None
        previous = current
    return result


def main():
    entries = []
    for name, (path, frames, frame, guard) in WEAPONS.items():
        with Image.open(PIXEL / path) as image:
            width, height = image.width // frames, image.height
            alpha = image.convert('RGBA').getchannel('A').crop((frame * width, 0, (frame + 1) * width, height))
        stop = guard if guard is not None else height
        data = {'size': [width, height], 'rectangles': rectangles(alpha, 0, stop), 'handle': rectangles(alpha, stop, height)}
        entries.append(f'  {json.dumps(name)}: {json.dumps(data, separators=(",", ":"))}')
    (SRC / 'playerWeaponBounds.json').write_text('{\n' + ',\n'.join(entries) + '\n}\n')


if __name__ == '__main__':
    main()
