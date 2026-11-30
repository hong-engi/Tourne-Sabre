import argparse
import io
import json
import math
from pathlib import Path
import sys

from PIL import Image
import numpy as np
import cv2

BASE = Path(__file__).resolve().parent


def cells_for(entry, source):
    columns, rows = entry['columns'], entry['rows']
    cells = []
    for row in range(rows):
        for column in range(columns):
            box = (round(column * source.width / columns), round(row * source.height / rows),
                   round((column + 1) * source.width / columns), round((row + 1) * source.height / rows))
            cell = source.crop(box)
            cell.putalpha(cell.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
            cells.append(cell)
    return cells


def source_anchor(entry, cell):
    bounds = cell.getbbox()
    if entry['id'] == '09-local-flame':
        mask = np.asarray(cell.getchannel('A'))
        top = round(bounds[3] - (bounds[3] - bounds[1]) * .07)
        _, xs = np.where(mask[top:bounds[3]] > 0)
        return float(np.median(xs)), float(bounds[3])
    if entry['mode'] in ('static', 'variants') or entry['id'] == '03-gravity-core':
        return (bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2
    return cell.width / 2, cell.height / 2


def reconstruct(entry, process, probe):
    source = Image.open(BASE / 'sources' / (entry['id'] + '.png')).convert('RGBA')
    cells = cells_for(entry, source)
    width, height = entry['frame_size']
    target_anchor = (width / 2, height - 4) if entry['id'] == '09-local-flame' else (width / 2, height / 2)
    anchors = [source_anchor(entry, cell) for cell in cells]
    pitch = (probe['step_x'] + probe['step_y']) / 2
    # One isotropic pitch and one target anchor keep all frames on the same scale.
    for cell, (x, y) in zip(cells, anchors):
        left, top, right, bottom = cell.getbbox()
        pitch = max(pitch, (x - left) / (target_anchor[0] - 2.5),
                    (right - x) / (width - target_anchor[0] - 2.5),
                    (y - top) / (target_anchor[1] - 2.5),
                    (bottom - y) / (height - target_anchor[1] - 2.5))
    pitch = math.ceil(pitch * 4) / 4
    frames = []
    metadata = []
    fixer_dir = BASE / 'fixer' / entry['id']
    fixer_dir.mkdir(parents=True, exist_ok=True)
    for index, (cell, (x, y)) in enumerate(zip(cells, anchors)):
        left, top = round(x - target_anchor[0] * pitch), round(y - target_anchor[1] * pitch)
        box = (left, top, left + round(width * pitch), top + round(height * pitch))
        crop = cell.crop(box)
        raw = io.BytesIO()
        crop.save(raw, format='PNG')
        # Fixer's OpenCV clustering otherwise changes its palette between runs.
        cv2.setRNGSeed(0)
        result = process(raw.getvalue(), mode='full', force_step=pitch)
        fixed = Image.open(io.BytesIO(result.pop('png'))).convert('RGBA')
        assert fixed.size == (width, height), (entry['id'], index, fixed.size)
        fixed.save(fixer_dir / f'{index:02d}.png')
        fixed.putalpha(fixed.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
        frames.append(fixed)
        metadata.append({'source_anchor': [x, y], 'source_crop': box, 'fixer': result})
    return frames, {'force_step': pitch, 'detected_step': [probe['step_x'], probe['step_y']],
                    'step_reason': '공통 등방 격자와 2px 이상 여백을 유지하며 요청 셀 안에 비례 보존',
                    'target_anchor': target_anchor, 'frames': metadata}


def quantize_shared(frames):
    visible = [pixel[:3] for frame in frames for pixel in frame.getdata() if pixel[3]]
    palette_source = Image.new('RGB', (len(visible), 1))
    palette_source.putdata(visible)
    palette = palette_source.quantize(colors=16, dither=Image.Dither.NONE)
    output = []
    for frame in frames:
        reduced = frame.convert('RGB').quantize(palette=palette, dither=Image.Dither.NONE).convert('RGBA')
        reduced.putalpha(frame.getchannel('A'))
        output.append(reduced)
    return output


def pack(frames):
    width, height = frames[0].size
    result = Image.new('RGBA', (width * len(frames), height))
    for index, frame in enumerate(frames):
        result.paste(frame, (index * width, 0))
    return result


def cleanup(entry, frames, corrections):
    edits = []
    palette = sorted({p for frame in frames for p in frame.getdata() if p[3]})
    compact = entry['mode'] == 'static'
    for index, frame in enumerate(frames):
        before = frame.copy()
        for y in range(frame.height):
            for x in range(frame.width):
                pixel = before.getpixel((x, y))
                if not pixel[3]:
                    frame.putpixel((x, y), (0, 0, 0, 0))
                    continue
                neighbours = [before.getpixel((i, j))[3] for j in range(max(0, y-1), min(frame.height, y+2))
                              for i in range(max(0, x-1), min(frame.width, x+2)) if (i, j) != (x, y)]
                if not any(neighbours) and (compact or max(pixel[:3]) < 70):
                    frame.putpixel((x, y), (0, 0, 0, 0))
                    edits.append({'frame': index, 'xy': [x, y], 'before': pixel, 'after': [0, 0, 0, 0], 'reason': '고립 잡음 제거'})
    for edit in corrections.get(entry['id'], []):
        index, x, y = edit['frame'], edit['xy'][0], edit['xy'][1]
        after = tuple(edit['rgba'])
        if after[3]:
            after = min(palette, key=lambda color: sum((color[k] - after[k]) ** 2 for k in range(3)))
        before = frames[index].getpixel((x, y))
        frames[index].putpixel((x, y), after)
        edits.append({**edit, 'before': before, 'after': after})
    return edits


def make_preview(entry, frames):
    scale = max(3, min(8, 256 // max(frames[0].size)))
    preview = []
    if entry['mode'] == 'variants':
        width, height = frames[0].size
        canvas = Image.new('RGB', (width * entry['columns'], height * entry['rows']), '#15232d')
        for index, frame in enumerate(frames):
            canvas.paste(frame, ((index % entry['columns']) * width, (index // entry['columns']) * height), frame)
        preview = [canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST)]
    else:
        for frame in frames:
            canvas = Image.new('RGB', frame.size, '#15232d')
            canvas.paste(frame, (0, 0), frame)
            preview.append(canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST))
    duration = max(40, round((entry['duration_ms'] or 400) / len(frames)))
    preview[0].save(BASE / 'previews' / (entry['id'] + '.gif'), save_all=True, append_images=preview[1:],
                    loop=0, duration=duration, disposal=2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('fixer_python', type=Path)
    parser.add_argument('--only')
    args = parser.parse_args()
    sys.path.insert(0, str(args.fixer_python))
    from pixelfixer.api import process
    entries = json.loads((BASE / 'manifest.json').read_text())
    probes = json.loads((BASE / 'fixer-probes/metadata.json').read_text())
    manual_path = BASE / 'manual-edits.json'
    corrections = json.loads(manual_path.read_text()) if manual_path.exists() else {}
    for folder in ('processed', 'quantized', 'previews'):
        (BASE / folder).mkdir(exist_ok=True)
    record_path = BASE / 'processing-metadata.json'
    records = json.loads(record_path.read_text()) if record_path.exists() else {}
    for entry in entries:
        if entry.get('source_kind', 'download') != 'download' or (args.only and entry['id'] != args.only):
            continue
        frames, metadata = reconstruct(entry, process, probes[entry['id']])
        frames = quantize_shared(frames)
        pack(frames).save(BASE / 'quantized' / (entry['id'] + '.png'))
        metadata['edits'] = cleanup(entry, frames, corrections)
        result = pack(frames)
        colors = {p[:3] for p in result.getdata() if p[3]}
        assert len(colors) <= 16
        assert set(result.getchannel('A').getdata()) == {0, 255}
        assert all(frame.getbbox() for frame in frames)
        result.save(BASE / 'processed' / (entry['id'] + '.png'))
        make_preview(entry, frames)
        entry['status'] = '가공 완료'
        if entry.get('runtime'):
            entry['runtime']['connected'] = False
        entry['processing'] = {'output': f"processed/{entry['id']}.png", 'preview': f"previews/{entry['id']}.gif",
                               'frame_size': entry['frame_size'], 'frames': len(frames), 'columns': len(frames), 'rows': 1,
                               'sheet_size': list(result.size), 'status': '가공 완료', 'source': f"sources/{entry['id']}.png"}
        metadata.update({'frame_size': entry['frame_size'], 'frames_count': len(frames), 'colors': len(colors),
                         'sheet_size': list(result.size), 'mode': entry['mode'], 'runtime_connected': False})
        records[entry['id']] = metadata
        (BASE / 'manifest.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2) + '\n')
        record_path.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n')
        print(entry['id'], result.size, len(colors), 'colors', len(metadata['edits']), 'local edits', flush=True)


if __name__ == '__main__':
    main()
