# Sprite registration brief (image Web UI)

You register the sprites one augment batch needs in the image Web UI data. You do not draw or generate images.

## Where
- Work only in `/Users/stonegi/git/Tourne-Sabre-balance`, and only in `frontend/art-source/effect-image-plan/` (manifest.json, prompts/, references/) and `EFFECT_IMAGE_PLAN.md`. An implementer may be editing source files at the same time.
- No ImageGen, no commit, no push.

## Read first
- `IMAGE_PROCESSING_WORKFLOW.md`: the manifest entry checklist (required fields, frame spec, status `미제작`).
- `EFFECT_DESIGN.md`: no generic border aura around characters; effects read as physical objects, slashes, sparks.
- Two or three of the latest entries in `manifest.json` (ids 29+) and their prompt TXT files: copy their field set and prompt structure exactly.
- The "증강 스프라이트" section of `EFFECT_IMAGE_PLAN.md`.

## Steps
1. You get a list of new sprites (id number, slug, augment ids, kind, short look) and reuse decisions from the main session. A Haiku explorer has already checked for duplicates (in both manifests); still skip any sprite whose look and purpose an existing manifest entry already covers, and report it.
2. Append each new entry to `manifest.json` **as text** before the final `]`, keeping the existing formatting (2-space indent, compact `[w, h]` pairs). Never rewrite the whole file with `json.dump`. Ids continue from the highest number in EITHER manifest: the worktree's and the user's checkout `/Users/stonegi/git/Tourne-Sabre/frontend/art-source/effect-image-plan/manifest.json` (it has uncommitted entries of its own, currently up to 84). Read the user's checkout only; never edit it. The user's knight items 23–26 stay where they are.
3. `sources`: the file where each augment is defined (`frontend/src/gameRules.js` or `frontend/src/skillBook.js`); grep to check.
4. Write `prompts/<id>.txt` in the same structure as recent prompts (including the `첨부할 레퍼런스: <id>.png` line).
5. Build the reference: `python3 frontend/art-source/effect-image-plan/prepare_references.py --only <id>`.
6. Add one table row per new sprite and the given reuse decisions to the "증강 스프라이트" section of `EFFECT_IMAGE_PLAN.md`.
7. Check: manifest parses (`python3 -c "import json;json.load(open(...))"`), every new prompt and reference file exists, `git diff` of manifest.json shows only added lines.

## Report (short)
- New entries: id, augments, kind, cell size, frames, mode.
- Skipped as duplicates, with the existing id.
- Files changed.
