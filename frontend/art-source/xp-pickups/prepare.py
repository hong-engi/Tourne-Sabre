"""ImageGen artwork -> Pixel Art Fixer -> pixel sprites.
Usage: python3 prepare.py /path/to/pixel-art-fixer/python [--cluster-only]
"""
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DEST = ROOT / 'frontend/src/assets/pixel'
CLUSTER_VARIANTS = {'xp-cluster': 24, 'xp-diamond': 28}
ATLAS_SPRITES = {'xp-chip': (0, 0), 'xp-gem': (1, 0), 'xp-crown': (1, 1)}

sys.path.insert(0, sys.argv[1])
from pixelfixer.api import process


def finish_cluster_variant(image):
    # Merge near-black pixels around the stair-step edges into one outline color.
    transparent = (0, 0, 0, 0)
    outline = (19, 20, 31, 255)
    pixels = [
        (outline if max(pixel[:3]) < 32 else pixel) if pixel[3] else transparent
        for pixel in image.getdata()
    ]
    rgba_palette = list(dict.fromkeys(pixels))
    indices = {pixel: index for index, pixel in enumerate(rgba_palette)}
    indexed = Image.new('P', image.size)
    indexed.putdata([indices[pixel] for pixel in pixels])
    indexed.putpalette([channel for pixel in rgba_palette for channel in pixel], rawmode='RGBA')
    assert list(indexed.convert('RGBA').getdata()) == pixels
    return indexed


def prepare_sprite(name, source, fixer_filename, force_step=None):
    result = process(source, mode='full', force_step=force_step)
    raw = Image.open(io.BytesIO(result.pop('png'))).convert('RGBA')
    raw.save(HERE / fixer_filename)
    bbox = raw.getchannel('A').getbbox()
    if not bbox:
        raise ValueError(f'{name}: empty reconstruction')
    raw = raw.crop(bbox)

    # Exclude transparent RGB from palette selection; preserve the binary mask.
    colors = [pixel[:3] for pixel in raw.getdata() if pixel[3]]
    visible = Image.new('RGB', (len(colors), 1))
    visible.putdata(colors)
    if name in CLUSTER_VARIANTS:
        palette = visible.quantize(colors=14, method=Image.Quantize.MAXCOVERAGE)
    else:
        palette = visible.quantize(colors=16)
    out = raw.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(raw.getchannel('A'))
    if name in CLUSTER_VARIANTS:
        out = finish_cluster_variant(out)
    pixels = out.convert('RGBA')
    colors = {pixel[:3] for pixel in pixels.getdata() if pixel[3]}
    assert len(colors) <= 16 and set(pixels.getchannel('A').getdata()) == {0, 255}
    if out.mode == 'P':
        out.save(DEST / f'{name}.png', bits=4)
    else:
        out.save(DEST / f'{name}.png')
    return {**result, 'native_size': list(out.size), 'visible_colors': len(colors)}


metadata_path = HERE / 'metadata.json'
metadata = json.loads(metadata_path.read_text())
if '--cluster-only' not in sys.argv[2:]:
    atlas = Image.open(HERE / 'atlas-source.png').convert('RGBA')
    w, h = atlas.size
    for name, (x, y) in ATLAS_SPRITES.items():
        cell = atlas.crop((x * w // 2, y * h // 2, (x + 1) * w // 2, (y + 1) * h // 2))
        buffer = io.BytesIO()
        cell.save(buffer, format='PNG')
        metadata[name] = prepare_sprite(name, buffer.getvalue(), f'{name}-fixer.png')
for name, step in CLUSTER_VARIANTS.items():
    source = (HERE / f'{name}-source.png').read_bytes()
    metadata[name] = prepare_sprite(name, source, f'{name}-variant-fixer.png', force_step=step)
    print(name, json.dumps(metadata[name]), flush=True)
metadata_path.write_text(json.dumps(metadata, indent=2) + '\n')

font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 16)
sprites = [
    ('xp-chip', 'CHIP', '1–3 XP', 14),
    ('xp-gem', 'GEM', '4–7 XP', 22),
    ('xp-cluster', 'CLUSTER', '8–11 XP', 30),
    ('xp-diamond', 'DIAMOND', '8–11 XP', 30),
    ('xp-crown', 'CROWN', '12+ XP', 40),
]
preview = Image.new('RGB', (240 * len(sprites), 350), '#111e24')
draw = ImageDraw.Draw(preview)
for i, (name, label, xp, height) in enumerate(sprites):
    sprite = Image.open(DEST / f'{name}.png').convert('RGBA')
    width = round(sprite.width * height / sprite.height)
    sprite = sprite.resize((width, height), Image.Resampling.NEAREST)
    sprite = sprite.resize((width * 5, height * 5), Image.Resampling.NEAREST)
    preview.paste(sprite, (i * 240 + (240 - sprite.width) // 2, 225 - sprite.height), sprite)
    draw.text((i * 240 + 32, 250), label, font=font, fill='#e6c87f')
    draw.text((i * 240 + 32, 280), xp, font=font, fill='#a8c4b7')
preview.save(HERE / 'preview.png')
