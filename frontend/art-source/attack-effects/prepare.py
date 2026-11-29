"""Prepare transparent projectile sprites with Pixel Art Fixer and local ink cleanup."""
import argparse
import colorsys
import io
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / 'src/assets/pixel/effects'
KINDS = ('sickle', 'wheel', 'seed', 'glass', 'feather')
SECOND_BATCH = ('spit', 'lantern', 'mud', 'frost', 'spark', 'cannonball', 'potion')
THIRD_BATCH = ('crescent', 'phoenix', 'impact')
FOURTH_BATCH = ('shield-break',)
FIFTH_BATCH = ('root-burst', 'root-strand', 'root-bog', 'forge-slam', 'forge-flame')
SIXTH_BATCH = ('flame-jet', 'burrow-strike', 'rhythm-bar', 'resonance-ripple', 'wind-wisp', 'seed-trap', 'potion-splash')
LARGE_EFFECTS = ('root-strand', 'root-bog', 'forge-flame', 'flame-jet', 'rhythm-bar')
OUTLINE = (16, 24, 35, 255)

def binary_alpha(im):
    return im.getchannel('A').point(lambda a: 255 if a >= 128 else 0)

def prepare(kind, process):
    source = Image.open(HERE / f'{kind}-source.png').convert('RGBA')
    alpha = binary_alpha(source)
    source.putalpha(alpha)
    source = source.crop(alpha.getbbox())
    buf = io.BytesIO()
    source.save(buf, format='PNG')
    cells = 64 if kind in LARGE_EFFECTS else 48 if kind in THIRD_BATCH + FOURTH_BATCH + FIFTH_BATCH + SIXTH_BATCH else 32
    step = max(source.size) / cells
    result = process(buf.getvalue(), mode='full', force_step=step)
    fixed = Image.open(io.BytesIO(result['png'])).convert('RGBA')
    fixed.save(HERE / f'{kind}-fixer.png')
    alpha = binary_alpha(fixed)
    fixed.putalpha(alpha)
    fixed = fixed.crop(alpha.getbbox())
    colors = [p[:3] for p in fixed.getdata() if p[3]]
    palette = Image.new('RGB', (len(colors), 1))
    palette.putdata(colors)
    palette = palette.quantize(colors=15, dither=Image.Dither.NONE)
    out = fixed.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(fixed.getchannel('A'))
    out = ImageOps.expand(out, border=1)
    out.save(HERE / f'{kind}-quantized.png')
    before = out.copy()
    edits = []
    for y in range(1, out.height - 1):
        for x in range(1, out.width - 1):
            old = before.getpixel((x, y))
            if not old[3]:
                continue
            adjacent = [before.getpixel((x+dx, y+dy))[3]
                        for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dx or dy]
            if not any(adjacent):
                new = (0, 0, 0, 0)
            elif not all(adjacent) and max(old[:3]) <= 48:
                new = OUTLINE
            else:
                continue
            if old != new:
                out.putpixel((x, y), new)
                edits.append([x, y, old, new])
    visible = len({p[:3] for p in out.getdata() if p[3]})
    assert visible <= 16 and set(out.getchannel('A').getdata()) == {0, 255}
    output = HERE / 'potion-cleaned.png' if kind == 'potion' else DEST / f'{kind}.png'
    out.save(output)
    return out, {'force_step': step, 'size': out.size, 'colors': visible, 'edits': edits}

def variant(image, source_kind, target_hue):
    """Change liquid colors while leaving glass, ink and cork untouched."""
    result = image.copy()
    pixels = []
    for r, g, b, alpha in image.getdata():
        hue, saturation, value = colorsys.rgb_to_hsv(r/255, g/255, b/255)
        first, last = (.17, .43) if source_kind == 'spit' else (.60, .95)
        if alpha and saturation > .35 and value > .22 and first <= hue <= last:
            rgb = colorsys.hsv_to_rgb(target_hue, saturation, value)
            pixels.append(tuple(round(c*255) for c in rgb) + (alpha,))
        else:
            pixels.append((r, g, b, alpha))
    result.putdata(pixels)
    assert result.tobytes() != image.tobytes()
    return result

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fixer_python')
    batches = {'first': KINDS, 'second': SECOND_BATCH, 'third': THIRD_BATCH,
               'fourth': FOURTH_BATCH, 'fifth': FIFTH_BATCH, 'sixth': SIXTH_BATCH}
    parser.add_argument('--batch', choices=batches, default='first')
    args = parser.parse_args()
    sys.path.insert(0, args.fixer_python)
    from pixelfixer.api import process
    kinds = batches[args.batch]
    frames = {}
    results = {}
    for kind in kinds:
        frames[kind], results[kind] = prepare(kind, process)
    if args.batch == 'second':
        for name, base, hue in [('spit-red','spit',.01), ('potion-green','potion',.32),
                                ('potion-red','potion',.01), ('potion-blue','potion',.59)]:
            frame = variant(frames[base], base, hue)
            colors = len({p[:3] for p in frame.getdata() if p[3]})
            assert colors <= 16 and set(frame.getchannel('A').getdata()) == {0, 255}
            frame.save(DEST / f'{name}.png')
            results[name] = {'source': base, 'hue': hue, 'colors': colors, 'size': frame.size}
            frames[name] = frame
        del frames['potion']
    large_preview = args.batch in ('fourth', 'fifth', 'sixth')
    cell_w, cell_h = (195, 130) if large_preview else (130, 120)
    sheet = Image.new('RGB', (cell_w*min(len(frames),5), cell_h*((len(frames)+4)//5)), '#172931')
    draw = ImageDraw.Draw(sheet)
    for i, (kind, out) in enumerate(frames.items()):
        x, y = cell_w*(i%5),cell_h*(i//5)
        sizes = (32, 40, 86) if large_preview else (16, 24, 32)
        for j, size in enumerate(sizes):
            factor = size / max(out.size)
            reduced = out.resize(tuple(round(v*factor) for v in out.size), Image.Resampling.NEAREST)
            if large_preview:
                sheet.paste(reduced, (x+8+sum(sizes[:j])+j*10,y+6), reduced)
            else:
                sheet.paste(reduced, (x+8+j*34,y+24), reduced)
        label_y = 96 if large_preview else 71
        draw.text((x+8,y+label_y), kind, fill='white')
        draw.text((x+8,y+label_y+18), ' / '.join(map(str,sizes)), fill='#adc8cd')
    prefix = '' if args.batch == 'first' else args.batch + '-'
    sheet.save(HERE / f'{prefix}preview.png')
    (HERE / f'{prefix}metadata.json').write_text(json.dumps(results, indent=2) + '\n')
