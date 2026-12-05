# Memo sprite redraws

Hand-drawn with Pillow on the native pixel grid (no ImageGen), 1px `#101823` outline, at most 16 colors, binary alpha.

- `gems.py`: `xp-chip.png` (kite-cut gem) and `xp-cluster.png` (brilliant-cut gem) replace the ore-like shards.
- `sprites.py`: `decoy.png` (rag doll for the masker's decoys), `skeleton-core.png` (bone pile with a glowing core, same footprint as `skeleton.png`), `gatekeeper-core.png` (crystal core shown during the gatekeeper core phase).

Run from the repo root: `python3 frontend/art-source/memo-sprites/gems.py` and `python3 frontend/art-source/memo-sprites/sprites.py`.
