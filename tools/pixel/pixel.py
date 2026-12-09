#!/usr/bin/env python3
"""Tourne-Sabre pixel asset pipeline (effect-image-plan).

Run from anywhere with any python3; it re-runs itself with an interpreter
that has Pillow/NumPy/SciPy/OpenCV. IDs may be full ("601-foo") or numeric ("601").

  doctor                      Python deps, Fixer checkout, Aseprite binary
  setup [--install-deps]      Clone Fixer at the verified commit (and pip install its deps)
  ingest ID=PATH ...          Keep a downloaded PNG byte-for-byte as sources/<ID>.png
  process ID ...              prepare_downloads.py --received for those IDs
  check [ID|PNG ...] [--all]  Size, <=16 colors, binary alpha, empty frames, edge touch
  preview ID ...              One contact sheet (frames zoomed, 1x, 32/40px icons)
  to-aseprite ID ... | --all  processed sheet -> aseprite/<ID>.aseprite (frames + durations)
  from-aseprite ID ...        aseprite/<ID>.aseprite -> checked palette PNG in processed/
  run ID=PATH ...             ingest -> process -> check -> preview -> to-aseprite
"""
import argparse
import datetime
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PLAN = ROOT / 'frontend/art-source/effect-image-plan'
LUA = Path(__file__).resolve().parent / 'sheet-to-aseprite.lua'
FIXER_REPO = 'https://github.com/Retro-Diffusion/pixel-art-fixer'
FIXER_COMMIT = 'ef376e57e1c272633ca2dbf5f29ec3fcf6596465'
FIXER_DIR = Path(os.environ.get('PIXEL_FIXER', '/private/tmp/tourne-pixel-fixer-eval'))
DEPS_CHECK = 'import numpy, scipy, cv2, PIL'
NO_DEPS_COMMANDS = {'doctor', 'setup'}


# ---------------------------------------------------------------- environment

def has_deps():
    try:
        exec(DEPS_CHECK, {})
        return True
    except ImportError:
        return False


def python_candidates():
    names = [os.environ.get('PIXEL_PYTHON'), '/usr/local/bin/python3', '/opt/homebrew/bin/python3',
             '/usr/bin/python3', shutil.which('python3')]
    seen = []
    for name in names:
        if name and Path(name).exists() and os.path.realpath(name) not in map(os.path.realpath, seen):
            seen.append(name)
    return seen


def ensure_python():
    if has_deps():
        return
    if not os.environ.get('PIXEL_REEXEC'):
        for candidate in python_candidates():
            if os.path.realpath(candidate) == os.path.realpath(sys.executable):
                continue
            if subprocess.run([candidate, '-c', DEPS_CHECK], capture_output=True).returncode == 0:
                os.environ['PIXEL_REEXEC'] = '1'
                os.execv(candidate, [candidate, __file__, *sys.argv[1:]])
    sys.exit('No python3 with Pillow/NumPy/SciPy/OpenCV. Run: python3 tools/pixel/pixel.py setup --install-deps')


def find_aseprite():
    linked = shutil.which('aseprite')
    names = [os.environ.get('ASEPRITE'), '/Applications/Aseprite.app/Contents/MacOS/aseprite',
             str(Path.home() / 'Applications/Aseprite.app/Contents/MacOS/aseprite'),
             str(Path.home() / 'Library/Application Support/Steam/steamapps/common/Aseprite/Aseprite.app/Contents/MacOS/aseprite'),
             # A symlinked binary cannot find its gui.xml; the resolved path can.
             os.path.realpath(linked) if linked else None]
    for name in names:
        if name and Path(name).is_file():
            return name
    return None


def require_aseprite():
    exe = find_aseprite()
    if not exe:
        sys.exit('Aseprite not found. Install it or set ASEPRITE=/path/to/Aseprite.app/Contents/MacOS/aseprite')
    return exe


def aseprite_error_message(returncode, stderr):
    """Format an Aseprite CLI failure with a clear hint when sandboxed on macOS."""
    detail = (stderr or '').strip()[:200]
    if returncode in (-6, 134) or 'Error creating directory' in detail:
        return f'sandbox/home access blocked (run outside sandbox or pass --no-aseprite): {detail}'
    return f'exit {returncode}: {detail}' if detail else f'exit {returncode}'


def fixer_commit():
    result = subprocess.run(['git', '-C', str(FIXER_DIR), 'rev-parse', 'HEAD'], capture_output=True, text=True)
    return result.stdout.strip() if result.returncode == 0 else None


def require_fixer():
    if not (FIXER_DIR / 'python/pixelfixer').is_dir():
        sys.exit(f'Fixer missing at {FIXER_DIR}. Run: python3 tools/pixel/pixel.py setup')
    if fixer_commit() != FIXER_COMMIT:
        print(f'warn: Fixer at {FIXER_DIR} is not the verified commit {FIXER_COMMIT[:8]}', file=sys.stderr)
    return FIXER_DIR / 'python'


# ---------------------------------------------------------------- plan data

def load(name, default=None):
    path = PLAN / name
    return json.loads(path.read_text()) if path.exists() else default


def save(name, data):
    (PLAN / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def manifest():
    entries = load('manifest.json')
    return entries, {entry['id']: entry for entry in entries}


def resolve_id(token, index):
    if token in index:
        return token
    matches = [id for id in index if id.split('-', 1)[0] == token]
    if len(matches) != 1:
        sys.exit(f'Unknown or ambiguous ID: {token}')
    return matches[0]


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def today():
    return datetime.date.today().isoformat()


def save_palette_png(path, image):
    """Lossless palette PNG when it is smaller and round-trips every RGBA value."""
    from PIL import Image
    colors = sorted(set(image.getdata()))
    original = io.BytesIO()
    image.save(original, format='PNG', optimize=True)
    best = original.getvalue()
    if len(colors) <= 256:
        indexes = {color: index for index, color in enumerate(colors)}
        indexed = Image.new('P', image.size)
        indexed.putpalette([channel for color in colors for channel in color[:3]])
        indexed.putdata([indexes[pixel] for pixel in image.getdata()])
        alpha = bytes(color[3] for color in colors)
        if 0 in alpha:
            indexed.info['transparency'] = alpha
        candidate = io.BytesIO()
        indexed.save(candidate, format='PNG', optimize=True)
        restored = Image.open(io.BytesIO(candidate.getvalue())).convert('RGBA')
        if restored.tobytes() == image.tobytes() and len(candidate.getvalue()) < len(best):
            best = candidate.getvalue()
    path.write_bytes(best)


def sheet_spec(entry):
    """(frame_size, frame count) of the processed sheet; older records keep them on the entry."""
    processing = entry.get('processing') or {}
    return processing.get('frame_size') or entry['frame_size'], processing.get('frames') or entry.get('frames') or 1


def frames_of(image, frame_size, count):
    width, height = frame_size
    return [image.crop((i * width, 0, (i + 1) * width, height)) for i in range(count)]


# ---------------------------------------------------------------- checks

def check_image(image, frame_size, count, tile=False, tails=()):
    """Return (problems, warnings, colors) for an RGBA horizontal sheet."""
    problems, warnings = [], []
    expected = (frame_size[0] * count, frame_size[1])
    if image.size != expected:
        problems.append(f'size {image.size[0]}x{image.size[1]} != {expected[0]}x{expected[1]}')
        return problems, warnings, None
    alpha = set(image.getchannel('A').getdata())
    if tile and alpha != {255}:
        problems.append('tile has transparent pixels')
    if not tile and alpha - {0, 255}:
        problems.append(f'non-binary alpha ({len(alpha - {0, 255})} levels)')
    colors = len({pixel[:3] for pixel in image.getdata() if pixel[3]})
    if colors > 16:
        problems.append(f'{colors} colors > 16')
    empty, touching = [], []
    for index, frame in enumerate(frames_of(image, frame_size, count)):
        box = frame.getchannel('A').getbbox()
        if not box:
            if index not in tails:
                empty.append(index)
        elif not tile and (box[0] == 0 or box[1] == 0 or box[2] == frame.width or box[3] == frame.height):
            touching.append(index)
    if empty:
        problems.append(f'empty frames {empty}')
    if touching:
        warnings.append(f'touches cell edge in frames {touching}')
    return problems, warnings, colors


def check_entry(entry, records):
    from PIL import Image
    processing = entry.get('processing')
    if not processing:
        return None
    path = PLAN / processing['output']
    if not path.is_file():
        return ['processed PNG missing'], [], None
    record = records.get(entry['id'], {})
    tails = {i for i, frame in enumerate(record.get('frames', [])) if isinstance(frame, dict) and frame.get('transparent_tail')}
    image = Image.open(path).convert('RGBA')
    return check_image(image, *sheet_spec(entry), entry.get('asset_type') == 'tile', tails)


def report(label, problems, warnings, colors, verbose):
    if problems:
        print(f'FAIL {label}: ' + '; '.join(problems + warnings))
    elif warnings:
        print(f'WARN {label}: ' + '; '.join(warnings))
    elif verbose:
        print(f'ok   {label}: {colors} colors')


def cmd_check(args):
    from PIL import Image
    entries, index = manifest()
    records = load('processing-metadata.json', {})
    failed = warned = passed = 0
    targets = [entry['id'] for entry in entries if entry.get('processing')] if args.all else args.targets
    for target in targets:
        if target.lower().endswith('.png') and Path(target).is_file():
            image = Image.open(target).convert('RGBA')
            size = tuple(map(int, args.frame_size.split('x'))) if args.frame_size else image.size
            count = args.frames or image.width // size[0]
            result = check_image(image, size, count)
            label = target
        else:
            id = resolve_id(target, index)
            result = check_entry(index[id], records)
            label = id
            if result is None:
                print(f'skip {id}: not processed')
                continue
        report(label, *result, args.verbose)
        failed += bool(result[0])
        warned += bool(result[1]) and not result[0]
        passed += not result[0] and not result[1]
    print(f'checked {failed + warned + passed}: {passed} ok, {warned} warn, {failed} fail')
    return 1 if failed else 0


# ---------------------------------------------------------------- commands

def cmd_doctor(_args):
    ok = True
    deps = has_deps() or any(subprocess.run([c, '-c', DEPS_CHECK], capture_output=True).returncode == 0
                             for c in python_candidates())
    print(f"python deps : {'ok' if deps else 'MISSING (setup --install-deps)'}")
    commit = fixer_commit()
    state = 'MISSING (setup)' if not (FIXER_DIR / 'python/pixelfixer').is_dir() else \
        ('ok' if commit == FIXER_COMMIT else f'commit {str(commit)[:8]} != {FIXER_COMMIT[:8]}')
    print(f'fixer       : {FIXER_DIR} {state}')
    exe = find_aseprite()
    if not exe:
        print('aseprite    : not found (only to/from-aseprite need it)')
    else:
        version_run = subprocess.run([exe, '--version'], capture_output=True, text=True)
        if version_run.returncode == 0:
            print(f"aseprite    : {exe} {version_run.stdout.strip()}")
        else:
            print(f"aseprite    : {exe} (FAILED: {aseprite_error_message(version_run.returncode, version_run.stderr)})")
    ok = deps and state == 'ok'
    return 0 if ok else 1


def cmd_setup(args):
    if not (FIXER_DIR / '.git').is_dir():
        subprocess.run(['git', 'clone', FIXER_REPO, str(FIXER_DIR)], check=True)
    if fixer_commit() != FIXER_COMMIT:
        subprocess.run(['git', '-C', str(FIXER_DIR), 'fetch', 'origin'], check=True)
        subprocess.run(['git', '-C', str(FIXER_DIR), 'checkout', FIXER_COMMIT], check=True)
    if args.install_deps:
        subprocess.run([sys.executable, '-m', 'pip', 'install', '-r', str(FIXER_DIR / 'python/requirements.txt')], check=True)
    return cmd_doctor(args)


def cmd_ingest(args):
    from PIL import Image
    entries, index = manifest()
    sources = load('source-manifest.json', {})
    ids = []
    for pair in args.pairs:
        token, sep, raw = pair.partition('=')
        if not sep:
            sys.exit(f'Expected ID=PATH, got {pair}')
        id = resolve_id(token, index)
        source = Path(raw).expanduser()
        data = source.read_bytes()
        image = Image.open(io.BytesIO(data))
        if image.format != 'PNG':
            sys.exit(f'{id}: {source.name} is {image.format}, not PNG')
        dest = PLAN / 'sources' / f'{id}.png'
        if dest.exists() and dest.read_bytes() != data:
            if not args.replace:
                sys.exit(f'{id}: sources/{dest.name} already differs; pass --replace to keep the old one in sources/replaced/')
            backup = PLAN / 'sources/replaced' / f'{id}-{sha256(dest.read_bytes())[:8]}.png'
            backup.parent.mkdir(exist_ok=True)
            shutil.move(dest, backup)
            print(f'{id}: previous source -> {backup.relative_to(PLAN)}')
        dest.write_bytes(data)
        record = sources.get(id, {})
        record.update({'original_name': source.name, 'sha256': sha256(data), 'source_size': list(image.size),
                       'received': today()})
        sources[id] = record
        index[id]['status'] = '원본 수령'
        ids.append(id)
        print(f'{id}: {source.name} {image.size[0]}x{image.size[1]}')
    save('source-manifest.json', sources)
    save('manifest.json', entries)
    return ids


def cmd_process(args, ids=None):
    entries, index = manifest()
    ids = ids or [resolve_id(token, index) for token in args.ids]
    records = load('processing-metadata.json', {})
    locked = [id for id in ids if records.get(id, {}).get('aseprite_edit')]
    if locked and not args.force:
        sys.exit(f'Hand-edited in Aseprite (process would overwrite): {locked}. Pass --force to redo.')
    missing = [id for id in ids if not (PLAN / 'sources' / f'{id}.png').is_file()]
    if missing:
        sys.exit(f'No source PNG: {missing}. Run ingest first.')
    fixer = require_fixer()
    before = load('source-manifest.json', {})
    command = [sys.executable, str(PLAN / 'prepare_downloads.py'), str(fixer), '--received']
    for id in ids:
        command += ['--only', id]
    code = subprocess.run(command, cwd=ROOT).returncode
    # prepare_downloads rewrites the source record; keep provenance from ingest.
    after = load('source-manifest.json', {})
    for id in ids:
        for key in ('original_name', 'received'):
            if key in before.get(id, {}) and id in after:
                after[id].setdefault(key, before[id][key])
    save('source-manifest.json', after)
    if code:
        sys.exit(code)
    return ids


def cmd_preview(args, ids=None):
    from PIL import Image, ImageDraw, ImageFont
    entries, index = manifest()
    ids = ids or [resolve_id(token, index) for token in args.ids]
    try:
        font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 13)
    except OSError:
        font = ImageFont.load_default()
    rows = []
    for id in ids:
        entry, processing = index[id], index[id].get('processing')
        if not processing:
            print(f'skip {id}: not processed')
            continue
        sheet = Image.open(PLAN / processing['output']).convert('RGBA')
        frame_size, count = sheet_spec(entry)
        frames = frames_of(sheet, frame_size, count)[:args.max_frames]
        width, height = frame_size
        scale = max(1, min(8, args.zoom // max(width, height)))
        parts = [frame.resize((width * scale, height * scale), Image.Resampling.NEAREST) for frame in frames]
        parts.append(sheet.crop((0, 0, min(sheet.width, args.max_frames * width), height)))
        if entry.get('asset_type') == 'icon':
            parts += [frames[0].resize((side, side), Image.Resampling.NEAREST) for side in (32, 40)]
        rows.append((id, parts))
    if not rows:
        return None
    gap = 8
    row_heights = [max(part.height for part in parts) + 22 for _, parts in rows]
    canvas_width = max(sum(part.width + gap for part in parts) for _, parts in rows) + gap
    canvas = Image.new('RGB', (canvas_width, sum(row_heights) + gap), '#15232d')
    draw = ImageDraw.Draw(canvas)
    y = gap
    for (id, parts), row_height in zip(rows, row_heights):
        draw.text((gap, y), id, fill='#dce8d7', font=font)
        x = gap
        for part in parts:
            canvas.paste(part, (x, y + 18), part)
            x += part.width + gap
        y += row_height
    out = Path(args.out) if args.out else Path(tempfile.gettempdir()) / 'tourne-pixel' / f'preview-{datetime.datetime.now():%H%M%S}.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out)
    print(f'preview: {out}')
    return out


def frame_duration(entry):
    total, count = entry.get('duration_ms') or 0, sheet_spec(entry)[1]
    return max(20, round(total / count)) if total and count > 1 else 100


def write_aseprite(exe, entry, overwrite):
    """Create aseprite/<ID>.aseprite; return (state, message) with state ok/keep/skip/fail."""
    from PIL import Image
    id, processing = entry['id'], entry.get('processing')
    if not processing:
        return 'skip', 'not processed'
    out = PLAN / 'aseprite' / f'{id}.aseprite'
    if out.exists() and not overwrite:
        return 'keep', f'aseprite/{out.name} exists (--overwrite to replace)'
    (width, height), count = sheet_spec(entry)
    sheet = Image.open(PLAN / processing['output']).convert('RGBA')
    duration = frame_duration(entry)
    with tempfile.TemporaryDirectory() as folder:
        # Palette PNGs would be read with Aseprite's default palette; hand over plain RGBA.
        rgba = Path(folder) / 'sheet.png'
        sheet.save(rgba)
        params = {'sheet': rgba, 'out': out, 'w': width, 'h': height, 'frames': count, 'duration': duration}
        command = [exe, '-b']
        for key, value in params.items():
            command += ['--script-param', f'{key}={value}']
        result = subprocess.run(command + ['--script', str(LUA)], capture_output=True, text=True)
        if result.returncode or not out.is_file():
            return 'fail', 'aseprite failed: ' + aseprite_error_message(result.returncode, result.stderr)
        try:
            same = export_aseprite(exe, out, Path(folder)).tobytes() == sheet.tobytes()
        except (subprocess.CalledProcessError, OSError) as error:
            same, result = False, error
        if not same:
            out.unlink()
            return 'fail', 'round trip changed pixels; nothing saved'
    return 'ok', f'aseprite/{out.name} ({count} frames, {duration}ms)'


def cmd_to_aseprite(args, ids=None):
    from concurrent.futures import ThreadPoolExecutor
    exe = require_aseprite()
    entries, index = manifest()
    batch = getattr(args, 'all', False)
    if batch:
        ids = [entry['id'] for entry in entries if entry.get('processing')]
    ids = ids or [resolve_id(token, index) for token in args.ids]
    (PLAN / 'aseprite').mkdir(exist_ok=True)
    counts = {}
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 4) as pool:
        results = pool.map(lambda id: (id, *write_aseprite(exe, index[id], args.overwrite)), ids)
        for done, (id, state, message) in enumerate(results, 1):
            counts[state] = counts.get(state, 0) + 1
            if not batch or state == 'fail':
                print(f'{state:4} {id}: {message}')
            elif done % 100 == 0:
                print(f'... {done}/{len(ids)}')
    print('to-aseprite: ' + ', '.join(f'{count} {state}' for state, count in sorted(counts.items())))
    return 1 if counts.get('fail') else 0


def export_aseprite(exe, source, folder):
    from PIL import Image
    sheet = folder / 'export.png'
    subprocess.run([exe, '-b', str(source), '--sheet', str(sheet), '--sheet-type', 'horizontal'],
                   check=True, capture_output=True, text=True)
    return Image.open(sheet).convert('RGBA')


def cmd_from_aseprite(args):
    exe = require_aseprite()
    entries, index = manifest()
    records = load('processing-metadata.json', {})
    code = 0
    for token in args.ids:
        id = resolve_id(token, index)
        entry, processing = index[id], index[id].get('processing')
        source = PLAN / 'aseprite' / f'{id}.aseprite'
        if not processing or not source.is_file():
            print(f'skip {id}: needs processing and aseprite/{source.name}')
            continue
        try:
            with tempfile.TemporaryDirectory() as folder:
                image = export_aseprite(exe, source, Path(folder))
        except subprocess.CalledProcessError as error:
            print(f'fail {id}: aseprite failed: {aseprite_error_message(error.returncode, error.stderr)}')
            code = 1
            continue
        record = records.get(id, {})
        tails = {i for i, frame in enumerate(record.get('frames', [])) if isinstance(frame, dict) and frame.get('transparent_tail')}
        problems, warnings, colors = check_image(image, *sheet_spec(entry), entry.get('asset_type') == 'tile', tails)
        report(id, problems, warnings, colors, True)
        if problems:
            code = 1
            continue
        save_palette_png(PLAN / processing['output'], image)
        record['aseprite_edit'] = {'file': f'aseprite/{source.name}', 'sha256': sha256(source.read_bytes()), 'date': today()}
        record['colors'] = colors
        records[id] = record
        print(f'{id}: processed/{id}.png updated from Aseprite')
    save('processing-metadata.json', records)
    return code


def cmd_run(args):
    ids = cmd_ingest(args)
    cmd_process(args, ids)
    entries, index = manifest()
    records = load('processing-metadata.json', {})
    for id in ids:
        result = check_entry(index[id], records)
        if result:
            report(id, *result, True)
    cmd_preview(args, ids)
    if not args.no_aseprite and find_aseprite():
        args.overwrite = True  # the sheet was just rebuilt; hand-edited items were refused by process
        cmd_to_aseprite(args, ids)
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('doctor')
    p = sub.add_parser('setup')
    p.add_argument('--install-deps', action='store_true')
    p = sub.add_parser('ingest')
    p.add_argument('pairs', nargs='+', metavar='ID=PATH')
    p.add_argument('--replace', action='store_true')
    p = sub.add_parser('process')
    p.add_argument('ids', nargs='+')
    p.add_argument('--force', action='store_true')
    p = sub.add_parser('check')
    p.add_argument('targets', nargs='*')
    p.add_argument('--all', action='store_true')
    p.add_argument('--frame-size', help='WxH for a plain PNG target')
    p.add_argument('--frames', type=int)
    p.add_argument('-v', '--verbose', action='store_true')
    for name in ('preview', 'run'):
        p = sub.add_parser(name)
        p.add_argument('ids' if name == 'preview' else 'pairs', nargs='+')
        p.add_argument('--out')
        p.add_argument('--zoom', type=int, default=128, help='target zoomed frame size in px')
        p.add_argument('--max-frames', type=int, default=12)
        if name == 'run':
            p.add_argument('--replace', action='store_true')
            p.add_argument('--force', action='store_true')
            p.add_argument('--no-aseprite', action='store_true')
            p.add_argument('--overwrite', action='store_true')
    p = sub.add_parser('to-aseprite')
    p.add_argument('ids', nargs='*')
    p.add_argument('--all', action='store_true', help='every processed manifest item')
    p.add_argument('--overwrite', action='store_true')
    p = sub.add_parser('from-aseprite')
    p.add_argument('ids', nargs='+')
    args = parser.parse_args()
    sys.stdout.reconfigure(line_buffering=True)  # keep order with prepare_downloads output
    if args.command not in NO_DEPS_COMMANDS:
        ensure_python()
    handler = {'doctor': cmd_doctor, 'setup': cmd_setup, 'ingest': cmd_ingest, 'process': cmd_process,
               'check': cmd_check, 'preview': cmd_preview, 'to-aseprite': cmd_to_aseprite,
               'from-aseprite': cmd_from_aseprite, 'run': cmd_run}[args.command]
    result = handler(args)
    sys.exit(result if isinstance(result, int) else 0)


if __name__ == '__main__':
    main()
