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
DIRECTIONAL_OFFSETS = {
    '332-forge-steam-vent': [-15, -7, 0, -2, -2, 0],
    '347-crab-cannon-muzzle': [-18, -4, 2, 0],
    '351-centipede-glass-volley-flash': [-24, 0, -14, -24],
    '721-duelist-slash': [-2, 0, -1, -1, -2, 0],
    '722-duelist-dash': [-2, -1, -1, 1],
}
# Sheets of one character share a pitch so switching between them keeps the body size.
MIN_PITCH = {
    '725-clock-judge-walk': 10.5, '726-clock-judge-thrust': 10.5, '727-clock-judge-shockwave': 10.5,
}
# Measured source pixel size, used as is when rounding it up would drift off the drawn grid.
EXACT_PITCH = {'858-clock-judge-walk-side': 8.11}
LEFT_ORIGIN_SHEETS = {
    '433-magnet-pull', '437-valve-knight-shield-slam', '438-valve-knight-steam',
    '453-augment-mini-king-slash', '461-infinite-thrust', '702-wind-path',
}
CELL_ANCHOR_SHEETS = {
    '378-turret-teleport-streak', '395-augment-crit-damage-transfer', '396-augment-flex-blade-echo',
    '416-augment-flash-iaido-followup', '420-augment-binding-thread-strip',
    '425-augment-soul-bond-tether', '436-hound-bite', '451-augment-heaven-smite-target',
    '452-augment-light-trail-cut', '454-augment-mini-king-dash',
    '700-sword-wall-wind', '701-sword-wall-net',
    '720-pendulum-scar', '721-duelist-slash', '722-duelist-dash', '723-duelist-triple-wave', '724-duelist-walk-8f',
    '725-clock-judge-walk', '726-clock-judge-thrust', '727-clock-judge-shockwave',
}
# Strips join end to end, so their art reaches both ends of the cell.
BAND_SHEETS = {
    '728-forge-flame-band', '731-smith-lava-crack', '733-rootcrown-root-wave', '738-rootcrown-root-strand',
}
# These sources already follow the requested grid. Keeping it preserves the origin and the full damage area.
NATIVE_GRID_SHEETS = BAND_SHEETS | {
    '730-smith-hammer-slam', '732-smith-steam-vent', '735-rootcrown-seed-trap', '736-rootcrown-path-burst',
    '737-rootcrown-shockwave', '740-rootcrown-knot-regrowth', '741-rootcrown-egg-hatch',
    '859-pendulum-axe-burning',
}
CELL_ANCHOR_SHEETS |= NATIVE_GRID_SHEETS
FILAMENT_SHEETS = {
    '420-augment-binding-thread-strip', '425-augment-soul-bond-tether',
    '700-sword-wall-wind', '702-wind-path',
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
        bound = cell.getbbox()
        if bound is None:
            continue
        left, top, right, bottom = bound
        pitch = max(pitch, (x - left) / (target_anchor[0] - 2.5),
                    (right - x) / (width - target_anchor[0] - 2.5),
                    (y - top) / (target_anchor[1] - 2.5),
                    (bottom - y) / (height - target_anchor[1] - 2.5))
    pitch = math.ceil(pitch * 4) / 4
    if entry['id'] in NATIVE_GRID_SHEETS:
        pitch = cells[0].height / height
    if entry['id'] in EXACT_PITCH:
        assert pitch <= math.ceil(EXACT_PITCH[entry['id']] * 4) / 4, (entry['id'], pitch)
        pitch = EXACT_PITCH[entry['id']]
    frames = []
    metadata = []
    fixer_dir = BASE / 'fixer' / entry['id']
    fixer_dir.mkdir(parents=True, exist_ok=True)
    for index, (cell, (x, y)) in enumerate(zip(cells, anchors)):
        left, top = round(x - target_anchor[0] * pitch), round(y - target_anchor[1] * pitch)
        box = (left, top, left + round(width * pitch), top + round(height * pitch))
        crop = cell.crop(box)
        if crop.getbbox() is None:
            empty = Image.new('RGBA', (width, height))
            empty.save(fixer_dir / f'{index:02d}.png')
            frames.append(empty)
            metadata.append({'source_anchor': [x, y], 'source_crop': box, 'transparent_tail': True})
            continue
        raw = io.BytesIO()
        fixer_crop = crop
        fixer_pitch = pitch
        if fixer_crop.width * fixer_crop.height > 3_900_000:
            fixer_crop = fixer_crop.resize((max(1, fixer_crop.width // 2), max(1, fixer_crop.height // 2)), Image.Resampling.BOX)
            fixer_pitch = pitch / 2
        fixer_crop.save(raw, format='PNG')
        # Fixer's OpenCV clustering otherwise changes its palette between runs.
        cv2.setRNGSeed(0)
        result = process(raw.getvalue(), mode='full', force_step=fixer_pitch)
        fixed = Image.open(io.BytesIO(result.pop('png'))).convert('RGBA')
        assert fixed.size == (width, height), (entry['id'], index, fixed.size)
        fixed.save(fixer_dir / f'{index:02d}.png')
        fixed.putalpha(fixed.getchannel('A').point(lambda a: 255 if a >= 128 else 0))
        preserve_filament = entry['id'] in FILAMENT_SHEETS or (not fixed.getbbox() and entry['mode'] == 'once')
        if preserve_filament:
            # Keep source coverage for filaments thinner than the restored grid.
            filament = crop.resize(fixed.size, Image.Resampling.BOX)
            filament.putalpha(filament.getchannel('A').point(lambda a: 255 if a >= 24 else 0))
            fixed = Image.alpha_composite(filament, fixed)
        frames.append(fixed)
        meta = {'source_anchor': [x, y], 'source_crop': box, 'fixer': result}
        if preserve_filament:
            meta['preserved_source_coverage'] = True
        metadata.append(meta)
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


def save_palette_png(path, image):
    colors = sorted(set(image.getdata()))
    indexes = {color: index for index, color in enumerate(colors)}
    indexed = Image.new('P', image.size)
    indexed.putpalette([channel for color in colors for channel in color[:3]])
    indexed.putdata([indexes[pixel] for pixel in image.getdata()])
    alpha = bytes(color[3] for color in colors)
    if 0 in alpha:
        indexed.info['transparency'] = alpha
    original = io.BytesIO()
    image.save(original, format='PNG', optimize=True)
    candidate = io.BytesIO()
    indexed.save(candidate, format='PNG', optimize=True)
    restored = Image.open(io.BytesIO(candidate.getvalue())).convert('RGBA')
    assert restored.size == image.size and restored.tobytes() == image.tobytes()
    path.write_bytes(min((original.getvalue(), candidate.getvalue()), key=len))


def prepare_attack_body(weapon_id):
    bodies = BASE.parents[1] / 'src/assets/pixel/enemies'
    if weapon_id == '355-pendulum-axe':
        name = '203-pendulum'
        body = Image.open(bodies / f'{name}.png').convert('RGBA')
        body.paste((0, 0, 0, 0), (0, 0, body.width, 26))
        body.paste(body.getpixel((21, 36)), (22, 37, 24, 50))
        body.paste(body.getpixel((24, 36)), (24, 38, 25, 50))
    elif weapon_id == '356-clockhand-sword':
        name = '204-clockhand'
        body = Image.open(bodies / f'{name}.png').convert('RGBA')
        body.paste((0, 0, 0, 0), (9, 37, 15, body.height))
    else:
        return
    save_palette_png(bodies / f'{name}-attack.png', body)


def fix_tiles(entry, source, process, preserve_alpha=False):
    width, height = entry['frame_size']
    assert width == height
    frames, boxes, metadata = [], [], []
    folder = BASE / 'fixer' / entry['id']
    folder.mkdir(exist_ok=True)
    for row in range(entry['rows']):
        for column in range(entry['columns']):
            x = round(column * source.width / entry['columns'])
            y = round(row * source.height / entry['rows'])
            right = round((column + 1) * source.width / entry['columns'])
            bottom = round((row + 1) * source.height / entry['rows'])
            assert right - x == bottom - y
            box = (x, y, right, bottom)
            crop = source.crop(box)
            pitch = (right - x) / width
            while crop.width * crop.height > 3_900_000 and pitch >= 2:
                new_w = max(width, crop.width // 2)
                new_h = max(height, crop.height // 2)
                crop = crop.resize((new_w, new_h), Image.Resampling.BOX)
                pitch = crop.width / width
            raw = io.BytesIO()
            crop.save(raw, format='PNG')
            cv2.setRNGSeed(0)
            result = process(raw.getvalue(), mode='full', force_step=pitch)
            tile = Image.open(io.BytesIO(result.pop('png'))).convert('RGBA')
            assert tile.size == (width, height)
            if preserve_alpha:
                alpha_src = tile.getchannel('A') if tile.getchannel('A').getextrema()[0] < 255 else crop.getchannel('A').resize((width, height), Image.Resampling.BOX)
                alpha_bin = alpha_src.point(lambda a: 255 if a >= 128 else 0)
                tile.putalpha(alpha_bin)
            else:
                tile.putalpha(255)
            tile.save(folder / f'{len(frames):02d}.png')
            frames.append(tile)
            boxes.append(box)
            metadata.append({'source_crop': box, 'force_step': pitch, 'fixer': result})
    reason = '투명 배경 랜드마크를 정사각 픽셀로 복원하고 이진 알파 보존' if preserve_alpha else '원본의 고정 타일 격자 전체를 정사각 픽셀로 복원'
    return frames, boxes, {'frames': metadata, 'step_reason': reason}


def join_tile_edges(frames):
    height, width = frames[0].height, frames[0].width
    pixels = np.array([np.asarray(frame) for frame in frames])[:, :, :, :3].astype(float)
    horizontal = np.median(np.concatenate((pixels[:, 0], pixels[:, -1])), axis=0)
    vertical = np.median(np.concatenate((pixels[:, :, 0], pixels[:, :, -1])), axis=0)
    corner = np.median(pixels[:, (0, height - 1), :][:, :, (0, width - 1)].reshape(-1, 3), axis=0)
    horizontal[[0, -1]] = vertical[[0, -1]] = corner
    for tile in pixels:
        for offset, weight in enumerate((1, .55, .2)):
            for row in (offset, height - 1 - offset):
                tile[row] = tile[row] * (1 - weight) + horizontal * weight
            for column in (offset, width - 1 - offset):
                tile[:, column] = tile[:, column] * (1 - weight) + vertical * weight
        tile[[0, -1]] = horizontal
        tile[:, [0, -1]] = vertical[:, None, :]
    return [Image.fromarray(np.uint8(np.rint(tile))).convert('RGBA') for tile in pixels]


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


def finish_animation(id, frames):
    if id in BAND_SHEETS:
        for frame in frames:
            left, _, right, _ = frame.getbbox()
            for x in [*range(left), *range(right, frame.width)]:
                edge = left if x < left else right - 1
                frame.paste(frame.crop((edge, 0, edge + 1, frame.height)), (x, 0))
        edits = [{'reason': '이어 붙일 때 틈이 없도록 양 끝 열을 채움'}]
        if id == '731-smith-lava-crack':
            region = (148, 2, 174, 10)
            frames[7].paste(frames[7].crop((98, 2, 124, 10)), region)
            edits.append({'frames': [7], 'region': region, 'reason': '생성 워터마크 자국을 같은 프레임의 바닥 무늬로 덮음'})
        return edits

    if id in {'521-thermal-shock-impact', '630-flying-wall-prison-burst'}:
        ceiling = 65 if id.startswith('521-') else 44
        for frame in frames[1:]:
            frame.putdata([
                (0, 0, 0, 0) if max(pixel[:3]) <= ceiling else pixel
                for pixel in frame.getdata()
            ])
        return [{'frames': [1, 2, 3], 'rgb_ceiling': ceiling,
                 'reason': '폭발 뒤에 남은 어두운 원형 바탕을 지워 잔광과 파편만 유지'}]

    if id in {'689-duelist-walk', '690-duelist-walk-proportions', '724-duelist-walk-8f'}:
        upper_body = (0, 0, frames[0].width, 44)
        reference = frames[0].crop(upper_body)
        for frame in frames[1:]:
            frame.paste(reference, upper_body)
        return [{'frames': list(range(1, len(frames))), 'region': upper_body,
                 'reason': '보행 중 투구와 몸통을 고정하고 무릎 아래와 옷자락 끝만 움직임'}]

    if id == '106-war-banner-wave-animation':
        reference = frames[0]
        pole_regions = [(0, 0, 14, 13), (0, 13, 11, 31), (0, 31, 16, reference.height)]
        for index, offset in enumerate((-1, -4, 0), start=1):
            frame = Image.new('RGBA', reference.size)
            frame.paste(frames[index], (offset, 0))
            for region in pole_regions:
                frame.paste(reference.crop(region), region)
            frames[index] = frame
        return [{'frames': [1, 2, 3], 'x_offsets': [-1, -4, 0], 'pole_regions': pole_regions,
                 'reason': '첫 프레임의 깃대에 맞춰 천의 접힘과 펴짐만 재생'}]

    if id == '206-rootcrown-knot-spore-burst':
        # These points follow the small particles in the last source cell.
        points = [(41, 10), (28, 11), (23, 13), (29, 18), (49, 23), (60, 28),
                  (11, 28), (15, 33), (60, 40), (12, 43), (24, 51), (17, 55),
                  (26, 56), (30, 59), (44, 61)]
        color = (131, 53, 116, 255)
        frame = Image.new('RGBA', frames[-1].size)
        for point in points:
            frame.putpixel(point, color)
        frames[-1] = frame
        return [{'frame': 3, 'points': points, 'rgba': color,
                 'reason': '축소 과정에서 사라진 외곽 포자를 낮은 명암으로 복원'}]

    if id == '346-stormray-dive-impact':
        frame = frames[-1]
        region = (33, 32, 47, 36)
        tail = frame.crop(region)
        # Use the penultimate frame's dim palette so the impact fades once.
        brightness_floor = 340
        palette = sorted({pixel for pixel in frames[-2].getdata() if pixel[3]})
        tail.putdata([
            min(palette, key=lambda color: sum((color[k] - pixel[k] * .32) ** 2 for k in range(3)))
            if pixel[3] and sum(pixel[:3]) >= brightness_floor else (0, 0, 0, 0)
            for pixel in tail.getdata()
        ])
        frame = Image.new('RGBA', frame.size)
        frame.paste(tail, region)
        frames[-1] = frame
        return [{'frame': 5, 'region': region, 'brightness_scale': .32, 'brightness_floor': brightness_floor,
                 'reason': '착지 섬광이 되살아나는 대신 지면에 짧고 어두운 바람만 남김'}]

    return []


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
        if entry['id'] in {'336-rootcrown-knot-regrowth', '348-crab-debris-slam'}:
            alpha &= ~((rgb.min(axis=2) > 186) & (np.ptp(rgb, axis=2) < 30))
    if entry['id'] in {'497-casino-bust-survival', '500-guardian-spirit-save', '510-one-strike-kill-hit'}:
        # Generated gray backing is opaque in these sheets.
        rgb = rgba[:, :, :3]
        alpha &= ~((rgb.max(axis=2) < 110) & (np.ptp(rgb, axis=2) < 18))
    if entry['id'] == '118-root-bog-ripple-animation':
        rgb = rgba[:, :, :3]
        # The pale opaque corners are remnants of the generated background.
        alpha &= ~((rgb.min(axis=2) > 200) & (np.ptp(rgb, axis=2) < 12))
    if entry['id'] in CELL_ANCHOR_SHEETS:
        rows = np.linspace(0, source.height, entry['rows'] + 1, dtype=int).tolist()
    else:
        rows = source_cuts(alpha.sum(axis=1), entry['rows'])
    cells, boxes = [], []
    for top, bottom in zip(rows, rows[1:]):
        if entry['id'] in CELL_ANCHOR_SHEETS or entry['frames'] < entry['rows'] * entry['columns']:
            columns = np.linspace(0, source.width, entry['columns'] + 1, dtype=int).tolist()
        else:
            columns = source_cuts(alpha[top:bottom].sum(axis=0), entry['columns'])
        for left, right in zip(columns, columns[1:]):
            if len(cells) == entry['frames']:
                break
            box = (left, top, right, bottom)
            cell = source.crop(box)
            mask = alpha[top:bottom,left:right].astype(np.uint8)
            if entry['id'] == '476-mini-game-ring':
                # Each source cell repeats the ring three times. The runtime draws each ring separately.
                row = round(mask.shape[0] * .49)
                side = round(mask.shape[1] * .22)
                mask[row:] = 0
                mask[:, :side] = mask[:, -side:] = 0
            if entry['id'] == '467-floor-drawing-fill':
                # Remove the separate directional marker beside the ground fill.
                mask[:, round(mask.shape[1] * .73):] = 0
            _, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
            transparent_tail = (entry['mode'] == 'once' and len(cells) == entry['frames'] - 1)
            if len(stats) < 2 and not transparent_tail:
                raise ValueError(f"{entry['id']} has a blank source cell at {box}")
            largest = stats[1:, cv2.CC_STAT_AREA].max(initial=0)
            flags = stats[:, cv2.CC_STAT_AREA] >= max(4, largest * .001)
            flags[0] = False
            cell.putalpha(Image.fromarray(flags[labels].astype(np.uint8) * 255))
            cells.append(cell)
            boxes.append(box)
    return cells, boxes


def fit_scar_arc(cell):
    """Remap the drawn arc onto the 240 degree, 62-83px band that deals damage."""
    size = cell.width
    middle = (size - 1) / 2
    image = np.asarray(cell)
    ys, xs = np.nonzero(image[:, :, 3])
    angles = np.abs(np.arctan2(ys - middle, xs - middle))
    radii = np.hypot(xs - middle, ys - middle)
    reach = np.percentile(angles, 99.9)
    body = angles < np.pi / 2
    inner, outer = np.percentile(radii[body], [1, 99])
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    angle = np.arctan2(y - middle, x - middle) * reach / np.radians(120)
    unit = size / 192
    radius = inner + (np.hypot(x - middle, y - middle) / unit - 62) * (outer - inner) / (83 - 62)
    map_x = (middle + radius * np.cos(angle)).astype(np.float32)
    map_y = (middle + radius * np.sin(angle)).astype(np.float32)
    warped = cv2.remap(image, map_x, map_y, cv2.INTER_NEAREST, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    warped[(np.abs(angle) > np.pi) | (radius < 0)] = 0
    print('scar arc', round(float(np.degrees(reach)), 1), 'deg, radii', round(inner / unit, 1), round(outer / unit, 1))
    return Image.fromarray(warped)


def received_anchors(entry, cells, boxes):
    bounds = [cell.getbbox() or (0, 0, cell.width, cell.height) for cell in cells]
    centers = [((left+right)/2, (top+bottom)/2) for left, top, right, bottom in bounds]
    width, height = entry['frame_size']
    id = entry['id']
    if id == '724-duelist-walk-8f':
        # The head stays still while walking, so it is the anchor for every frame.
        anchors = []
        for cell, (_, top, _, bottom) in zip(cells, bounds):
            head = cell.crop((0, top, cell.width, top + (bottom - top) // 4)).getbbox()
            anchors.append(((head[0] + head[2]) / 2, top))
        return anchors, (width / 2, 3)
    if id == '858-clock-judge-walk-side':
        # The clock ring fixes x while the sword sways. The shared ground line of each row keeps the body's dip.
        anchors = []
        for index, (cell, (_, top, _, bottom)) in enumerate(zip(cells, bounds)):
            ring = cell.crop((0, top, cell.width, top + (bottom - top) // 4)).getbbox()
            row = index // entry['columns'] * entry['columns']
            ground = max(box[1] + bound[3] for box, bound in zip(boxes[row:row + entry['columns']], bounds[row:]))
            anchors.append(((ring[0] + ring[2]) / 2, ground - boxes[index][1]))
        return anchors, (38, 76)
    if id == '871-clockhand-carve-flame':
        # The flame head stays put while the tail grows upward, so the round head centre is the anchor.
        anchors = []
        for cell, (_, top, _, bottom) in zip(cells, bounds):
            mask = np.asarray(cell.getchannel('A')) > 0
            low = mask[top + (bottom - top) // 2:bottom]
            _, xs = np.where(low)
            widest = max(int(np.count_nonzero(row)) for row in low)
            anchors.append(((xs.min() + xs.max()) / 2, bottom - widest / 2))
        return anchors, (width / 2, height / 2)
    if id in CELL_ANCHOR_SHEETS:
        return [(cell.width / 2, cell.height / 2) for cell in cells], (width / 2, height / 2)
    if id in LEFT_ORIGIN_SHEETS:
        return [(bound[0], y) for bound, (_, y) in zip(bounds, centers)], (3, height / 2)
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
            stop = min(start + columns, len(cells))
            strongest = max(range(start, stop), key=lambda i: np.count_nonzero(cells[i].getchannel('A')))
            y = centers[strongest][1]
            anchors.extend((x, y) for x, _ in centers[start:stop])
        return anchors, (width/2, height/2)
    return centers, (width/2, height/2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('fixer_python', type=Path)
    parser.add_argument('--only', action='append')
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
    processed_ids = set()
    for entry in entries:
        id = entry['id']
        if args.only and id not in args.only:
            continue
        groups = 1
        if args.received:
            path = BASE / 'sources' / (id + '.png')
            if id in redraws or not path.is_file() or (entry.get('processing') and not args.only):
                continue
            source = Image.open(path).convert('RGBA')
            if entry['frames'] == 1 and source.width >= 1024 and source.height >= 1024:
                arr = np.array(source)
                # Strip isolated Gemini sparkle watermark in bottom-right corner if disconnected.
                x0, y0 = int(source.width * 0.88), int(source.height * 0.88)
                corner = arr[y0:, x0:, 3] > 24
                if corner.any() and int(corner.sum()) <= 2000 and not (arr[y0, x0:, 3] > 24).any() and not (arr[y0:, x0, 3] > 24).any():
                    arr[y0:, x0:] = 0
                    source = Image.fromarray(arr, 'RGBA')
            transparent_tile = False
            if entry['asset_type'] == 'tile':
                transparent_tile = source.getpixel((0, 0))[3] == 0 and source.getpixel((source.width - 1, source.height - 1))[3] == 0
                frames, boxes, metadata = fix_tiles(entry, source, process, preserve_alpha=transparent_tile)
                cell_bounds = [(0, 0, right - left, bottom - top) for left, top, right, bottom in boxes]
            else:
                cells, boxes = received_cells(entry, source)
                if id == '720-pendulum-scar':
                    cells = [fit_scar_arc(cell) for cell in cells]
                anchors, target = received_anchors(entry, cells, boxes)
                frames, metadata = reconstruct(entry, process, {'step_x': MIN_PITCH.get(id, 0), 'step_y': MIN_PITCH.get(id, 0)}, cells, anchors, target)
                metadata['step_reason'] = '원본 투명 구간과 실제 외곽을 기준으로 공통 등방 격자 가공'
                metadata.pop('detected_step')
                cell_bounds = [cell.getbbox() for cell in cells]
            assert len(frames) == entry['frames'], id
            sources[id] = {'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'source_size': list(source.size),
                           'source_grid': [entry['columns'], entry['rows']], 'source_cells': boxes,
                           'source_cell_bounds': cell_bounds}
            groups = entry['rows'] if id in {'96-elemental-reaction', '100-jump-pad'} else 1
        else:
            if id not in probes or entry.get('source_kind', 'download') != 'download':
                continue
            frames, metadata = reconstruct(entry, process, probes[id])
        frames = quantize_shared(frames)
        pack(frames).save(BASE / 'quantized' / (entry['id'] + '.png'))
        if entry['asset_type'] == 'tile' and not transparent_tile:
            frames = quantize_shared(join_tile_edges(frames))
            metadata['edits'] = [{'reason': '타일 연결부 3px의 명암을 공통 가장자리에 맞추고 외곽 1px을 일치시킴'}]
        elif entry['asset_type'] == 'tile' and transparent_tile:
            metadata['edits'] = []
        else:
            metadata['edits'] = cleanup(entry, frames, corrections)
            metadata['edits'].extend(finish_animation(id, frames))
            if id in FILAMENT_SHEETS:
                metadata['edits'].append({'reason': '복원 격자보다 가는 연결선을 원본 알파 커버리지로 보존'})
        if id in DIRECTIONAL_OFFSETS:
            for index, offset in enumerate(DIRECTIONAL_OFFSETS[id]):
                if not offset:
                    continue
                shifted = Image.new('RGBA', frames[index].size)
                shifted.paste(frames[index], (offset, 0))
                frames[index] = shifted
                metadata['edits'].append({'frame': index, 'offset': [offset, 0], 'reason': '프레임 간 골반 위치 고정' if entry['asset_type'] == 'body' else '프레임 간 발사구 원점 고정'})
        if id == '143-lancer-sprite-animation':
            frames = lancer_walk(frames)
        result = pack(frames)
        colors = {p[:3] for p in result.getdata() if p[3]}
        assert len(colors) <= 16
        assert set(result.getchannel('A').getdata()) == ({255} if entry['asset_type'] == 'tile' and not transparent_tile else {0, 255})
        transparent_tails = {index for index, meta in enumerate(metadata.get('frames', [])) if meta.get('transparent_tail')}
        assert all(frame.getbbox() or index in transparent_tails for index, frame in enumerate(frames)), id
        output = BASE / 'processed' / (entry['id'] + '.png')
        if args.received:
            save_palette_png(output, result)
            prepare_attack_body(id)
        else:
            result.save(output)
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
        processed_ids.add(id)
        print(entry['id'], result.size, len(colors), 'colors', len(metadata['edits']), 'local edits', flush=True)
    # Other runs may have saved their own items meanwhile: reload and replace only ours.
    done = {entry['id']: entry for entry in entries if entry['id'] in processed_ids}
    latest = json.loads((BASE / 'manifest.json').read_text())
    (BASE / 'manifest.json').write_text(json.dumps([done.get(entry['id'], entry) for entry in latest], ensure_ascii=False, indent=2) + '\n')
    latest = json.loads(record_path.read_text()) if record_path.exists() else {}
    latest.update({id: records[id] for id in done})
    record_path.write_text(json.dumps(latest, ensure_ascii=False, indent=2) + '\n')
    if args.received:
        latest = json.loads(source_path.read_text())
        latest.update({id: sources[id] for id in done})
        source_path.write_text(json.dumps(latest, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
