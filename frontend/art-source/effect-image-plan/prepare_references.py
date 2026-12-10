"""Compose per-effect reference sheets from existing sprites and received artwork."""
from pathlib import Path
import argparse
import json
import math

from PIL import Image, ImageDraw, ImageFont


BASE = Path(__file__).resolve().parent
ROOT = BASE.parents[2]
ASSETS = ROOT / "frontend/src/assets/pixel"
ROLE_LABELS = {
    "caster": "시전자 / 사용자",
    "target": "효과가 붙는 대상",
    "style": "기존 효과 / 형태·재질",
}


def get_fonts():
    candidates = [
        "/System/Library/Fonts/AppleSDGothicNeo.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/truetype/nanum/NanumGothic.ttf",
    ]
    for name in candidates:
        if Path(name).is_file():
            return [ImageFont.truetype(name, size) for size in (27, 19, 16)]
    raise SystemExit("한글 폰트가 필요합니다: AppleSDGothicNeo 또는 Noto Sans CJK를 설치하세요.")


def draw_redraw_reference(sheet, draw, item_id, y, label_font, small):
    sources = BASE / "sources"
    path = (sources / f"{item_id}.png").resolve()
    if path.parent != sources.resolve() or path.name != f"{item_id}.png":
        raise ValueError(f"Invalid redraw source: {item_id}")
    with Image.open(path) as original:
        sprite = original.convert("RGBA")
    bounds = sprite.getchannel("A").getbbox()
    if bounds:
        sprite = sprite.crop(bounds)
    sprite.thumbnail((936, 320), Image.Resampling.LANCZOS)
    draw.text((24, y), "다시 그릴 원본 · 실루엣과 동작 참고", font=label_font, fill="#88e2d1")
    draw.rounded_rectangle((24, y + 36, 1000, y + 390), radius=10, fill="#142731")
    sheet.paste(sprite, ((sheet.width - sprite.width) // 2, y + 204 - sprite.height // 2), sprite)
    draw.text((38, y + 368), path.name, font=small, fill="#a6c7d4")


def compose(entry, fonts):
    title, label_font, small = fonts
    subjects = entry["reference_subjects"]
    actors = [s for s in subjects if s["role"] != "style"]
    styles = [s for s in subjects if s["role"] == "style"]
    groups = [("WHO USES IT · 시전자와 대상", actors),
              ("VISUAL LANGUAGE · 효과의 형태와 재질", styles)]
    # Labels and panels are reference UI, rendered at display resolution.
    width, columns, card_h, gap = 1024, 3, 238, 12
    redraw_of = entry.get("redraw_of")
    redraw_height = 408 if redraw_of else 0
    card_w = (width - 48 - gap * (columns - 1)) // columns
    height = 118 + sum(42 + math.ceil(len(items) / columns) * (card_h + gap)
                       for _, items in groups if items) + redraw_height + 44
    sheet = Image.new("RGB", (width, height), "#0b1220")
    draw = ImageDraw.Draw(sheet)
    draw.text((24, 18), entry["name"], font=title, fill="#eff8ff")
    draw.text((24, 56), entry["id"], font=small, fill="#8fbdca")
    asset_names = {'effect': '이펙트', 'body': '몸체 스프라이트', 'weapon': '무기',
                   'projectile': '투사체', 'icon': '아이콘', 'tile': '타일',
                   'backdrop': '배경'}
    requested = asset_names.get(entry.get('asset_type', 'effect'), '요청한 스프라이트')
    draw.text((24, 83), f"참고 그림은 맥락·재질 기준입니다. 생성할 것은 {requested}입니다.",
              font=small, fill="#b3c8d5")
    y = 118
    if redraw_of:
        draw_redraw_reference(sheet, draw, redraw_of, y, label_font, small)
        y += redraw_height
    for heading, items in groups:
        if not items:
            continue
        draw.text((24, y), heading, font=label_font, fill="#88e2d1")
        y += 42
        for i, item in enumerate(items):
            x = 24 + (i % columns) * (card_w + gap)
            cy = y + (i // columns) * (card_h + gap)
            draw.rounded_rectangle((x, cy, x + card_w, cy + card_h),
                                   radius=10, fill="#142731")
            path = (ASSETS / item["path"]).resolve()
            if not path.is_relative_to(ASSETS.resolve()):
                raise ValueError(f"Asset outside pixel directory: {item['path']}")
            sprite = Image.open(path).convert("RGBA")
            scale = max(1, min(5, 172 // max(sprite.size)))
            preview = sprite.resize((sprite.width * scale, sprite.height * scale),
                                    Image.Resampling.NEAREST)
            preview.thumbnail((card_w - 28, 172), Image.Resampling.NEAREST)
            sheet.paste(preview, (x + card_w // 2 - preview.width // 2,
                                 cy + 92 - preview.height // 2), preview)
            draw.text((x + 14, cy + 174), item["label"], font=label_font,
                      fill="#edf8ff")
            draw.text((x + 14, cy + 201), ROLE_LABELS[item["role"]],
                      font=small, fill="#a6c7d4")
            draw.text((x + 14, cy + 220), Path(item["path"]).name,
                      font=small, fill="#6f93a5")
        y += math.ceil(len(items) / columns) * (card_h + gap)
    footer = "배경 패널·글자는 생성 결과에 넣지 마세요."
    if entry.get('asset_type', 'effect') == 'effect':
        footer += " 시전자 본체도 제외합니다."
    draw.text((24, height - 34), footer,
              font=small, fill="#a6c7d4")
    sheet.save(BASE / entry["reference"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", help="Regenerate one manifest ID")
    args = parser.parse_args()
    entries = json.loads((BASE / "manifest.json").read_text())
    chosen = [e for e in entries if not args.only or e["id"] == args.only]
    if not chosen:
        parser.error("Unknown effect ID")
    generated = [e for e in chosen if e.get('reference') and not e.get('reference_pinned')]
    fonts = get_fonts() if generated else None
    for entry in generated:
        compose(entry, fonts)
    print(f"Composed {len(generated)} item-specific reference sheets from existing assets.")


if __name__ == "__main__":
    main()
