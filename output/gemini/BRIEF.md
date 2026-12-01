# Augment batch brief (Tourne Sabre, Gemini spec batches)

You implement one batch of augments from a Gemini implementation spec (`output/gemini/spec-NN.json` in the main checkout) as real, playable augments.

## Where to work
- Work ONLY in `/Users/stonegi/git/Tourne-Sabre-balance` (a detached worktree at origin/main). Never edit `/Users/stonegi/git/Tourne-Sabre` (the user's checkout) or `/Users/stonegi/git/Tourne-Sabre-augments`.
- Do not commit, push or branch. The main session commits.
- Do not change existing augment definitions' lines unless a fix is asked for. Add new lines.
- Do not touch `frontend/art-source/`, `EFFECT_IMAGE_PLAN.md`, `AGENTS.md`, `GEMINI_PROMPT.md`: another agent or the main session owns them.

## Read first (skim, do not read whole large files)
- `AGENTS.md`: "Skill, spell and augment descriptions" (tooltip wording rules) and "Comments".
- `LAB.md`: "Editing coefficients", "Card previews", "Trigger situations".
- `EFFECT_DESIGN.md` only if you add drawing code.
- Reference batches built from Gemini specs: `git log --oneline --grep "Add augment batch"` (14 onward). Follow their patterns and reuse their shared mechanics: chest/mystery/vending orbs + `openChest`, `arenaAugs`/`sizeEnemy`, `pveXpScale`, `stats()` pvp argument, zone `bounce`/`cap`/`rehitMs`, `dashReach`, `wardMs`, `decoyFor`/`decoyDamage`, `setExtras`, per-batch server hook files `backend/src/game/batchNN.js`.
- Since commit 8a77881b augments can grant skills and spells (`acquireAbility`, `offerOptionAvailable`, `augmentOffer.acquisitions`). Check how that works before touching offers or `chooseSync`.

## The spec
- Follow it: id, name, tier, tree, defineIn, requires, needsAugment, stack, vals, description, hooks. `action: "skip"` items are skipped; `upgrade` items add `lab.upgradeOf` to `UPGRADES`.
- It was written by another model and may be wrong. If a field contradicts the code (missing function, description not matching vals, PvP-breaking mechanic), implement the closest correct version and report the deviation. Check id and Korean name collisions (grep `AUGMENTS` in gameRules.js and `EXCLUSIVE`/`NEW_AUGMENTS` in skillBook.js).
- `needsAugment` arrays in the code mean "any of" (`available()` uses `.some`). When the spec says both/all prerequisites must be owned (e.g. f01–f18 fusion cards, notes mention needsAugmentAll), add or reuse a `needsAll` array field checked with `.every` in `available()` and list it as "A와 B 보유" in AUGMENT.md. `requires` arrays: reuse the existing requiresAll/COMBOS mechanism.
- Skills have no Q/W/E/R keys and no charges (auto-cast). Spells D/F still have keys. Numbers are already halved per AUGMENT_PLAN.md "증강 수치 절반 조정".

## Implementation rules
1. Every number goes in `vals`, read at use time via `AUGMENT_VALS.<id>.<key>` (or `v(id).key` in `modifiers()`). Cooldown reductions are `cooldownCut`.
2. Descriptions follow AGENTS.md (short Korean, `합니다/습니다`, additive `+N%`, multiplicative `N배`, reductions `N% 감소`, no absolute ranges). Numbers must match `vals`.
3. Server (`skillEngine.js`, `enemies.js`, `progression.js`, `batchNN.js`) owns damage, statuses, zones, heals, shields; client (`skills.js`, `skillCasts.js`, `frameUpdater.js`) owns sword motion and casts. Reuse existing mechanisms before inventing new ones. Keep caps on counts/radius/duration so many enemies don't slow the server. PvE-only effects get `pveOnly`-style gating.
4. Classify enemies by explicit data (type lists/fields in `bestiary.js`/`enemies.js`), never by `Function.toString`.
5. Visuals: reuse existing zone/projectile/fx drawing. Add small drawing to `mapdraw.js` only when nothing existing can show the effect (EFFECT_DESIGN.md, no generic border aura). Never create image assets.
6. Lab: add each id to one concept in `augmentGroups.js` `TAGS` (and `UPGRADES` when applicable). Add `codexScenario.js` `OVERRIDES` when the trigger needs a training-ground condition. For exclusive augments that change a skill's shape, make the card preview show it.
7. Add `AUGMENT.md` entries in the existing format and update its counts.

## Checks (in the worktree)
- `node -e "require('./frontend/src/gameRules.js')"` loads.
- `NODE_OPTIONS=--openssl-legacy-provider npm run build --prefix frontend` passes.
- Do not run the test suites. Restore `frontend/node_modules/.cache/.eslintcache` with `git checkout` after building.
- Comments: default none.

## Commit message file
Write it to the path given in your task prompt: subject `Add augment batch <N>: <n> Lab drafts from Gemini spec <NN>` (n = augments actually added), a blank line, a body listing `draftId augmentId` pairs (wrapped at ~75 chars) plus one sentence per notable shared-code change, a blank line, then exactly `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Report (short, no logs)
- Table: draft id → augment id, name, tier, where defined.
- Deviations, skips, renames.
- Sprite candidates table: augment, kind (body/effect/icon), what currently covers it.
- Files changed.
