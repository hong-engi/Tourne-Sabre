"""Prepare the second gatekeeper on the same logical grid as the first."""
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

HERE = Path(__file__).resolve().parent
ASSET = HERE.parents[1] / 'src/assets/pixel/gatekeeper-b.png'
NAVY = (16, 24, 35, 255)


def prepare(fixer_path):
    sys.path.insert(0, fixer_path)
    from pixelfixer.api import process

    source = Image.open(HERE / 'source.png').convert('RGBA')
    alpha = source.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    source.putalpha(alpha)
    source = source.crop(alpha.getbbox())
    stream = io.BytesIO()
    source.save(stream, format='PNG')
    step = max(source.size) / 64
    fixed = process(stream.getvalue(), mode='full', force_step=step)
    (HERE / 'fixer.png').write_bytes(fixed['png'])
    im = Image.open(HERE / 'fixer.png').convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox())
    # The existing twin uses a 56-cell body inside two pixels of padding.
    scale = 56 / max(im.size)
    im = im.resize(tuple(max(1, round(v * scale)) for v in im.size), Image.Resampling.BOX)
    alpha = im.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    visible = [p[:3] for p, a in zip(im.getdata(), alpha.getdata()) if a]
    sample = Image.new('RGB', (len(visible), 1))
    sample.putdata(visible)
    palette = sample.quantize(colors=12, dither=Image.Dither.NONE)
    im = im.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGBA')
    im.putalpha(alpha)
    im.save(HERE / 'quantized.png')
    im = ImageOps.expand(im, border=2)
    outline = Image.new('RGBA', im.size, NAVY)
    outline.putalpha(im.getchannel('A').filter(ImageFilter.MaxFilter(3)))
    outline.alpha_composite(im)
    outline.save(HERE / 'before-cleanup.png')
    outline.save(ASSET)
    (HERE / 'metadata.json').write_text(json.dumps({
        'fixerCommit': 'ef376e57e1c272633ca2dbf5f29ec3fcf6596465',
        'mode': 'full', 'forceStep': step, 'logicalLongEdge': 56,
        'size': outline.size,
    }, indent=2) + '\n')


if __name__ == '__main__':
    prepare(sys.argv[1])
