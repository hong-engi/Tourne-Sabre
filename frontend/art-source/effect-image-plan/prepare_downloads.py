import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import sys

from PIL import Image
import numpy as np
import cv2

BASE = Path(__file__).resolve().parent
HUD_BACKDROP_CROPS = {
    '226-augment-hud-laser-pointer': (270, 270, 756, 755),
    '234-augment-hud-dragon-breath': (180, 210, 845, 817),
    '253-augment-hud-sheath': (183, 180, 844, 845),
    '257-augment-hud-bowling-ball': (158, 200, 866, 820),
    '269-augment-hud-contact-counter-blade': (205, 215, 813, 790),
    '293-augment-hud-eraser-sword': (175, 175, 860, 860),
}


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


def reconstruct(entry, process, probe, cells=None, anchors=None, target_anchor=None):
    if cells is None:
        source = Image.open(BASE / 'sources' / (entry['id'] + '.png')).convert('RGBA')
        cells = cells_for(entry, source)
    width, height = entry['frame_size']
    if target_anchor is None:
        target_anchor = (width / 2, height - 4) if entry['id'] == '09-local-flame' else (width / 2, height / 2)
    if anchors is None:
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


def lancer_walk(frames):
    left, ready, right = frames
    width, height = ready.size
    left_step = ready.copy()
    left_step.paste(left.crop((0, 55, width, height)), (0, 55))
    right_step = ready.copy()
    right_step.paste(right.crop((0, 55, width, height)), (0, 55))
    # Match the planted foot to the portrait's baseline without moving the coat hem.
    right_step.paste(right.crop((0, 62, width, height)), (0, 61))
    return [ready, left_step, ready, right_step]


def make_preview(entry, frames, groups=1):
    scale = max(3, min(8, 256 // max(frames[0].size)))
    preview = []
    if entry['mode'] == 'variants':
        width, height = frames[0].size
        canvas = Image.new('RGB', (width * entry['columns'], height * entry['rows']), '#15232d')
        for index, frame in enumerate(frames):
            canvas.paste(frame, ((index % entry['columns']) * width, (index // entry['columns']) * height), frame)
        preview = [canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST)]
    else:
        width, height = frames[0].size
        steps = len(frames) // groups
        for index in range(steps):
            canvas = Image.new('RGB', (width, height * groups), '#15232d')
            for group in range(groups):
                frame = frames[group * steps + index]
                canvas.paste(frame, (0, group * height), frame)
            preview.append(canvas.resize((canvas.width * scale, canvas.height * scale), Image.Resampling.NEAREST))
    duration = max(40, round((entry['duration_ms'] or 400) / len(preview)))
    preview[0].save(BASE / 'previews' / (entry['id'] + '.gif'), save_all=True, append_images=preview[1:],
                    loop=0, duration=duration, disposal=2)


def source_cuts(weights, count):
    size = len(weights)
    cuts = [0]
    for index in range(1, count):
        middle = round(index * size / count)
        drift = round(size / count * .24)
        options = range(middle - drift, middle + drift + 1)
        cuts.append(min(options, key=lambda p: (weights[p-1:p+2].sum(), abs(p-middle))))
    return [*cuts, size]


def received_cells(entry, source):
    rgba = np.asarray(source)
    alpha = rgba[:, :, 3] >= 128
    asset_number = int(entry['id'].split('-', 1)[0])
    if asset_number >= 131:
        rgb = rgba[:, :, :3]
        red, green, blue = rgb.transpose(2, 0, 1)
        # These Web UI sources retain magenta backing in gaps and an isolated
        # generator stamp 96 source pixels in from the lower-right edges.
        alpha &= ~((red > 220) & (green < 130) & (blue > 210))
        x, y = source.width - 144, source.height - 144
        stamp = alpha[y:y+48, x:x+48]
        if stamp.shape == (48, 48) and 650 <= int(stamp.sum()) <= 1000:
            stamp[:] = False
        if entry['id'] in HUD_BACKDROP_CROPS:
            left, top, right, bottom = HUD_BACKDROP_CROPS[entry['id']]
            alpha[:top] = alpha[bottom:] = False
            alpha[:, :left] = alpha[:, right:] = False
        if entry['id'] == '302-electrified-charge-mark':
            for edge in np.linspace(0, source.width, entry['columns'] + 1, dtype=int):
                alpha[:, max(0, edge-25):edge+25] = False
            alpha[:20] = False
            alpha[-20:] = False
    if entry['id'] == '118-root-bog-ripple-animation':
        rgb = rgba[:, :, :3]
        # The pale opaque corners are remnants of the generated background.
        alpha &= ~((rgb.min(axis=2) > 200) & (np.ptp(rgb, axis=2) < 12))
    rows = source_cuts(alpha.sum(axis=1), entry['rows'])
    cells, boxes = [], []
    for top, bottom in zip(rows, rows[1:]):
        columns = source_cuts(alpha[top:bottom].sum(axis=0), entry['columns'])
        for left, right in zip(columns, columns[1:]):
            box = (left, top, right, bottom)
            cell = source.crop(box)
            mask = alpha[top:bottom,left:right].astype(np.uint8)
            _, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
            if len(stats) < 2:
                raise ValueError(f"{entry['id']} has a blank source cell at {box}")
            flags = stats[:, cv2.CC_STAT_AREA] >= max(4, stats[1:, cv2.CC_STAT_AREA].max() * .001)
            flags[0] = False
            cell.putalpha(Image.fromarray(flags[labels].astype(np.uint8) * 255))
            cells.append(cell)
            boxes.append(box)
    return cells, boxes


def received_anchors(entry, cells, boxes):
    bounds = [cell.getbbox() for cell in cells]
    centers = [((left+right)/2, (top+bottom)/2) for left, top, right, bottom in bounds]
    width, height = entry['frame_size']
    id = entry['id']
    if id == '306-swordsaint-sprite-animation-redraw':
        return [(x, bound[3]) for (x, _), bound in zip(centers, bounds)], (width/2, height-3)
    if id in {'31-meteor-sword-fall', '42-meteor-rock', '53-anvil-drop'}:
        ground = max(box[1]+bound[3] for box, bound in zip(boxes, bounds))
        return [(x, ground-box[1]) for (x, _), box in zip(centers, boxes)], (width/2, height-4)
    if id in {'29-mini-sword-saint', '32-gambler-chest', '44-mystery-box', '45-dog-walk', '50-trojan-horse', '52-vending-machine', '213-energy-drink-can'}:
        return [(x, bound[3]) for (x, _), bound in zip(centers, bounds)], (width/2, height-4)
    if entry['mode'] == 'once' and id not in {'97-stagger-mark'}:
        # A shrinking burst keeps its world origin when only off-centre sparks remain.
        columns = entry['columns']
        anchors = []
        for start in range(0, len(cells), columns):
            stop = start + columns
            strongest = max(range(start, stop), key=lambda i: np.count_nonzero(cells[i].getchannel('A')))
            y = centers[strongest][1]
            anchors.extend((x, y) for x, _ in centers[start:stop])
        return anchors, (width/2, height/2)
    return centers, (width/2, height/2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('fixer_python', type=Path)
    parser.add_argument('--only')
    parser.add_argument('--received', action='store_true', help='Process received sources that have no finished sheet')
    args = parser.parse_args()
    sys.path.insert(0, str(args.fixer_python))
    from pixelfixer.api import process
    entries = json.loads((BASE / 'manifest.json').read_text())
    redraws = {entry['redraw_of'] for entry in entries if 'redraw_of' in entry}
    probes = json.loads((BASE / 'fixer-probes/metadata.json').read_text())
    manual_path = BASE / 'manual-edits.json'
    corrections = json.loads(manual_path.read_text()) if manual_path.exists() else {}
    for folder in ('processed', 'quantized', 'previews'):
        (BASE / folder).mkdir(exist_ok=True)
    record_path = BASE / 'processing-metadata.json'
    records = json.loads(record_path.read_text()) if record_path.exists() else {}
    source_path = BASE / 'source-manifest.json'
    sources = json.loads(source_path.read_text())
    cv2.setNumThreads(1)
    for entry in entries:
        id = entry['id']
        if args.only and id != args.only:
            continue
        groups = 1
        if args.received:
            path = BASE / 'sources' / (id + '.png')
            if id in redraws or not path.is_file() or (entry.get('processing') and not args.only):
                continue
            source = Image.open(path).convert('RGBA')
            cells, boxes = received_cells(entry, source)
            assert len(cells) == entry['frames'], id
            anchors, target = received_anchors(entry, cells, boxes)
            # The input frames are painted at different pitches. Fit one square
            # pixel pitch to the actual source bounds and the shared cell budget.
            frames, metadata = reconstruct(entry, process, {'step_x': 0, 'step_y': 0}, cells, anchors, target)
            metadata['step_reason'] = '원본 투명 구간과 실제 외곽을 기준으로 공통 등방 격자 가공'
            metadata.pop('detected_step')
            sources[id] = {'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'source_size': list(source.size),
                           'source_grid': [entry['columns'], entry['rows']], 'source_cells': boxes,
                           'source_cell_bounds': [cell.getbbox() for cell in cells]}
            groups = entry['rows'] if id in {'96-elemental-reaction', '100-jump-pad'} else 1
        else:
            if id not in probes or entry.get('source_kind', 'download') != 'download':
                continue
            frames, metadata = reconstruct(entry, process, probes[id])
        frames = quantize_shared(frames)
        pack(frames).save(BASE / 'quantized' / (entry['id'] + '.png'))
        metadata['edits'] = cleanup(entry, frames, corrections)
        if id == '143-lancer-sprite-animation':
            frames = lancer_walk(frames)
        result = pack(frames)
        colors = {p[:3] for p in result.getdata() if p[3]}
        assert len(colors) <= 16
        assert set(result.getchannel('A').getdata()) == {0, 255}
        assert all(frame.getbbox() for frame in frames)
        result.save(BASE / 'processed' / (entry['id'] + '.png'))
        make_preview(entry, frames, groups)
        entry['status'] = '가공 완료'
        if entry.get('runtime'):
            entry['runtime']['connected'] = False
        entry['processing'] = {'output': f"processed/{entry['id']}.png", 'preview': f"previews/{entry['id']}.gif",
                               'frame_size': entry['frame_size'], 'frames': len(frames), 'columns': len(frames), 'rows': 1,
                               'sheet_size': list(result.size), 'status': '가공 완료', 'source': f"sources/{entry['id']}.png"}
        if groups > 1:
            entry['processing']['animation_groups'] = groups
        metadata.update({'frame_size': entry['frame_size'], 'frames_count': len(frames), 'colors': len(colors),
                         'sheet_size': list(result.size), 'mode': entry['mode'], 'runtime_connected': False})
        records[entry['id']] = metadata
        print(entry['id'], result.size, len(colors), 'colors', len(metadata['edits']), 'local edits', flush=True)
    (BASE / 'manifest.json').write_text(json.dumps(entries, ensure_ascii=False, indent=2) + '\n')
    record_path.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n')
    if args.received:
        source_path.write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
