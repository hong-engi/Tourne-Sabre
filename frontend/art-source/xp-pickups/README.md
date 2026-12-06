# Experience pickup progression

Built-in ImageGen produced `atlas-source.png` using the exact prompt in `prompt.txt`. Each of its four cells was reconstructed with Pixel Art Fixer (open-source Python implementation, full mode), reduced to at most 16 visible colors without dithering, then trimmed at transparent margins. The original unquantized atlas reconstructions are retained as `*-fixer.png`.

| XP | Sprite | Native size | Display height |
| --- | --- | --- | --- |
| 1–3 | Amber chip (`xp-chip.png`) | 13×22 | 14 CSS px |
| 4–7 | Faceted gemstone (`xp-gem.png`) | 37×33 | 22 CSS px |
| 8–11 | Amber cluster (`xp-cluster.png`) | 35×39 | 30 CSS px |
| 8–11 | Amber diamond (`xp-diamond.png`) | 30×40 | 30 CSS px |
| 12+ | Crown cluster (`xp-crown.png`) | 57×49 | 40 CSS px |

Runtime PNGs are in `frontend/src/assets/pixel/`. Tier selection lives in `frontend/src/xpPickups.js`. Both the arena and lobby background use these tiers. The two 8–11 XP sprites are also used for upper-tier kill rewards at 50 px high. Each item's ID determines its sprite and animation phase. Width follows each sprite's native proportions.

Reproduce using the same Pixel Art Fixer checkout recorded in `../pixel/README.md` / the comparison records:

```sh
python3 frontend/art-source/xp-pickups/prepare.py /path/to/pixel-art-fixer/python
```

The two ImageGen sources are `xp-cluster-source.png` and `xp-diamond-source.png`. The prompts and reference order are in `cluster-variants-prompts.txt`. Auto-detection followed details smaller than the edge steps. Full mode with forced steps of 24 and 28 source pixels, respectively, recovers each sprite's grid. The `*-variant-fixer.png` files preserve those reconstructions before finishing. The finishing pass unifies the outline as `#13141f`, including edge pixels at (0,17), (34,17), and (32,25) on the cluster and (27,23), (3,24), and (10,35) on the diamond. Each indexed PNG has 13 visible colors and binary alpha.

Regenerate the two XP variants and the preview from the repo root:

```sh
python3 frontend/art-source/xp-pickups/prepare.py /path/to/pixel-art-fixer/python --cluster-only
```

`preview.png` shows the full set at relative in-game sizes, magnified 5× with nearest-neighbor sampling.
