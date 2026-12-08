"""Recolor the existing knight sheets for the Sword Saint's sword skin."""

from pathlib import Path

from PIL import Image


PIXEL_DIR = Path(__file__).resolve().parents[2] / "src" / "assets" / "pixel"
OUTPUT_DIR = PIXEL_DIR / "knight-swordsaint"
SHEETS = ("knight", "knight-walk", "knight-directions", "knight-thrust",
          "knight-fall", "knight-dash", "knight-hurt")

# The cyan trim takes the sword's bronze and gold. The steel keeps its
# highlight steps, with cooler gray midtones against the warm trim.
SWAP = {
    "000000": "000000",
    "01070e": "100e12",
    "010912": "141319",
    "010a15": "1b1920",
    "020810": "0a090e",
    "030b15": "252427",
    "06333a": "534534",
    "1f4850": "66513a",
    "207776": "93713a",
    "55ada0": "c19a51",
    "61767c": "42434d",
    "7c9092": "62626d",
    "9ebbb0": "83828e",
    "b3c2b7": "a5a3ad",
    "dae0cd": "d0c8c3",
}


def main():
    OUTPUT_DIR.mkdir(exist_ok=True)
    indexes = {tuple(bytes.fromhex(rgb)): index for index, rgb in enumerate(SWAP, 1)}
    palette = bytes(3) + bytes.fromhex("".join(SWAP.values()))
    for name in SHEETS:
        with Image.open(PIXEL_DIR / f"{name}.png") as image:
            source = image.convert("RGBA")
        alpha = {value for _, value in source.getchannel("A").getcolors()}
        if alpha != {0, 255}:
            raise ValueError(f"{name}: expected binary alpha")
        sprite = Image.new("P", source.size)
        sprite.putpalette(palette)
        sprite.putdata([
            0 if a == 0 else indexes[r, g, b]
            for r, g, b, a in source.getdata()
        ])
        sprite.save(OUTPUT_DIR / f"{name}.png", bits=4, transparency=0, optimize=True)


if __name__ == "__main__":
    main()
