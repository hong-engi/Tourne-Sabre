"""Thin the doubled outline at the mace tip after automatic outlining."""
import json
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
im = Image.open(HERE / 'before-cleanup.png').convert('RGBA')
edits = []
for x, y in [(43, 56), (47, 56), (43, 57), (47, 57), (44, 58), (46, 58)]:
    before = im.getpixel((x, y))
    after = (0, 0, 0, 0)
    im.putpixel((x, y), after)
    edits.append({'x': x, 'y': y, 'before': before, 'after': after})
visible = {p[:3] for p in im.getdata() if p[3]}
assert len(visible) <= 16
assert set(im.getchannel('A').getdata()) == {0, 255}
im.save(HERE.parents[1] / 'src/assets/pixel/gatekeeper-b.png')
(HERE / 'cleanup-log.json').write_text(json.dumps(edits, indent=2) + '\n')
