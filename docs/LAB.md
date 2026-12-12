# Lab (도감) Guide

Read this file before working on the Lab (도감) or acting on what the user wrote in it. The Lab is the in-game review page for enemies, skills, spells and augments. It shows every item with the real game code, and the user's memos are saved to files in the repository.

## Opening it

| Tab | URL (dev server `:3000`) | Shows |
| --- | --- | --- |
| 몬스터 | `/?lab`, `&enemy=<type>` opens one | every enemy moving and attacking with the real server AI; 정렬 보스 컨셉 groups them by boss theme (boss, elite, theme enemies), 목록 shows a flat list; the **변칙** filter lists the variants (`VARIANTS` in `enemyNames.js`), each opening its representative enemy with that variant, and the opened enemy's **변칙 개체** menu (`&variant=<id>`) respawns any enemy as a variant (거대·질풍·광란 …, see [ENEMIES.md](ENEMIES.md) 1.3a) |
| 플레이어 | `/?lab&tab=player` | live training ground with editable `PLAYER_BASE` stats (`hp`, `hpPerLevel`, `damage`, `damagePerLevel`, `moveAccel`, `swSpeedDeg`, `swLength`, `swWidth`, `bladeGap`, `r`, `knockback`) saved directly to `frontend/src/gameRules.js` (`PlayerLab.js`) |
| 스킬 | `/?lab&tab=skill`, `&item=<id>` opens one | skill icons and descriptions; open a card for the fullscreen training ground |
| 이펙트 비교 | `/?lab&tab=effects`, `&effect=frost-trail` or `&effect=ember` selects a sample | compare the frost trail before and after combining overlapping areas, or compare 잿불 꽃 with its pixel prototype. The frost trail also has a density control |
| 주문 | `/?lab&tab=spell`, `&item=<id>` opens one | spell icons and descriptions; open a card for the fullscreen training ground |
| 증강 | `/?lab&tab=augment&item=<id>` | augment descriptions; 정렬 groups cards by 등급 / 시너지 / 컨셉 / 스킬 / 강화 단계, the left sidebar jumps to groups, and an opened augment lists 연관 증강 |
| 증강 아이디어 | `/?lab&tab=augmentIdea` | unimplemented augment drafts: click a card for the full-screen editor (effect, feedback, tier, status); ⌘+arrows previous/next and mark the draft being left 적용 요청 (unless it is already 적용 요청 or 보류), Esc closes; 삭제 removes at once, checkboxes (Shift for a range) delete several; ⌘+1–4 sets its tier (silver to transcendent), ⌘+Backspace deletes it; ⌘+Z undoes deletes until the page is reloaded (`AugmentIdeas.js`) |
| 아이콘 | `/?lab&tab=icon&item=<id>` | dev-only pixel editor for the description stat icons (`{atk=}`, `{len=}` …): the base icon from `ICON_PATHS` itself is never rewritten: erasing base pixels saves a per-icon `cut` mask, and paint goes to `layers` on top (tools 연필 B / 지우개 E (also right click) / 원본 복구 R / 스포이드 I (also ⌥Option+click); arrows move the painted layer; 자동 테두리 adds a dark outline without covering base pixels; 원본 칸 보호 blocks edits on base pixels; ⌘Z/⌘S). 원본 can point an icon at another icon's base (e.g. `swordCrit` → `crit`). Saved to `frontend/src/iconBadges.json` via `PUT /lab/icon-badges/:id` (`IconLab.js`) |

- The live combat tabs need the backend on `:8080` (`npm run watch --prefix backend`). The effect comparison runs on the frontend alone. The supervisor restarts the backend only once `GET /map/player` is empty. A restart wipes players.
- **에이전트 확인 링크 안내:** 이펙트·몬스터·스킬·주문·증강 변경 결과를 사용자에게 확인받을 때는 상대 경로(`/?lab&...`) 대신 바로 클릭해 열 수 있는 전체 로컬 URL(`http://localhost:3000/?lab&...`)을 답변에 함께 띄운다(예: 증강 `http://localhost:3000/?lab&tab=augment&item=devourerStar`, 스킬 `http://localhost:3000/?lab&tab=skill&item=<id>`, 주문 `http://localhost:3000/?lab&tab=spell&item=<id>`, 몬스터 `http://localhost:3000/?lab&enemy=<type>`).
- Header buttons switch tabs, and the tab is kept in the URL. In an opened item, ⌘+arrow keys move to the previous or next item, and Esc closes it.
- In local training arenas, **칼 판정** shows the current sword hitboxes over the sprites. Use `&hitboxes=1` to open an arena with the overlay enabled.
- Open **몬스터 → 변칙** (`/?lab&view=variants`) to preview each variant and player burn. Select an effect to see it loop, pause it on a frame, or replay it from the start. The cards below open the live combat examples.
- Open **증강 → 변칙 길들이기** (`/?lab&tab=augment&item=anomalyTamer`) to fight a pack with weakened fire, frost, rift and toxic variants.
- The standalone feedback page runs via `node tools/feedback/server.js` at `http://localhost:3002`. It lists the same skills, spells, and augments and saves feedback to the same file.

## Files

| Area | Files |
| --- | --- |
| Page shell, 몬스터 tab | `frontend/src/EnemyLab.js`, `EnemyLab.css` (mounted from `index.js` when the URL has `?lab`) |
| Live arena (both kinds of tab) | `frontend/src/LabStage.js`: `LabStage`, `LabPortrait`, `makeLabPlayer(kit)`, `showLabHit` |
| 스킬/주문/증강 tabs | `frontend/src/CodexLab.js` (card list + training ground) |
| Card catalog | `frontend/src/codexCatalog.js`: `catalog(rules)` |
| Augment 정렬 / 연관 증강 | `frontend/src/augmentGroups.js`: add a new augment id to `TAGS` (and to `UPGRADES` when it is a stronger or weaker form of another); an untagged one shows under 미분류 |
| Skill and spell card icons | `frontend/src/SkillIcon.js` |
| Trigger situations | `frontend/src/codexScenario.js`: `scenarioFor(item)`, `SITUATIONS`, `OVERRIDES` |
| Drawing | `drawLabScene` / `drawLabPortrait` in `frontend/src/mapdraw.js` (enemies, hazards, skill zones, walls, decoys, detached blades, level-up aura) |
| Enemy names | `frontend/src/enemyNames.js` (`ENEMY_NAMES`, `ENEMY_SUMMARY`, `BOSS_PATTERNS`) |
| Monster concept groups | `frontend/src/enemyThemes.js` (`ENEMY_THEMES`): add a new enemy type to its boss theme's `members`; an unlisted one shows under 미분류 |
| Server sims | `backend/src/game/lab.js` (`EnemyLab`: `step`, `stepPlay`, `codexStep`, `codexReset`, notes and feedback stores) |
| Routes | `backend/src/routes/lab.js` |
| Tests | `frontend/src/EnemyLab.test.js`, `CodexLab.test.js`, `labScene.test.js`, `shared-modules.test.js`; `backend/src/game/lab.test.js` |

### Routes (`/lab/...`)

- Enemies: `GET /types`, `PUT /types/:type` (body `{key, value}`), `GET /state?types=a,b&attack=1&still=1`, `POST /step/:type` (directly controlled knight), `POST /reset/:type`, `GET /notes`, `PUT /notes/:type`.
- Variants (변칙): `GET /variants` returns each variant's numeric fields; `POST /variants/:id` (body `{key, value}`, 403 in production) rewrites the literal in `backend/src/game/variants.js` and applies it live. Shown in the enemy tab's 변칙 filter under 능력치.
- Player: `GET /player`, `PUT /player` (body `{key, value}`) reads/writes `PLAYER_BASE` in `frontend/src/gameRules.js`.
- Codex: `POST /codex/:id/step` (body: knight pose, `poses`, `bursts`, `skillState`, `hp`, `setup`, `spellCasts`), `POST /codex/:id/reset`, `GET /feedback`, `PUT /feedback/:id`.
- Boss patterns: `PUT /boss-pattern/:type/:index` (body `{text}`) rewrites that pattern's `desc` in `BOSS_PATTERNS` (`enemyNames.js`).
- Names: `PUT /name/:section/:id` (body `{name}`) saves the display name to `enemyNames.js`, `gameRules.js`, or `skillBook.js`.
- Tooltip: `PUT /description/:id` (body `{text, section}`) rewrites the description in `gameRules.js` or `skillBook.js`. The section disambiguates IDs such as `reverse`; `section: 'enemy'` rewrites the monster's `ENEMY_SUMMARY` line in `enemyNames.js`.
- Ideas: `GET /ideas`, `POST /ideas` (body `{tab, text}`).
- Augment drafts: `GET /augment-ideas`, `PUT /augment-ideas/:id` (body: any of `effect`, `feedback`, `tier`, `status`, `reviewed`).
- `POST /augment-ideas/delete` (body `{ids}`) removes drafts and returns `{removed}`; `POST /augment-ideas/restore` (body `{removed}`) puts them back.
- Synergies (tag-only groups & augment assignments): `GET /synergies`, `POST /synergies` (body `{name, description, color?}`), `PUT /synergies/:id`, `DELETE /synergies/:id`, `PUT /synergies/augment/:id` (body `{synergies: [...]}`).
- In production (`NODE_ENV=production`), the note and feedback writes return 403.

## How the arenas work

- Each enemy type and each codex item runs in its own private `EnemyArena`, held at threat 1. These arenas never touch the real arena or the database, and idle ones are dropped after 60 s.
- The knight moves locally with the real client skill code (`skills.js`, `skillCasts.js`). Each poll sends sword poses and cast bursts, and the server's `skillEngine.js` owns damage, zones, statuses, heals and shields, exactly as in the game.
- **Codex training ground.** The knight carries the item in its kit: a skill sits on Q, a spell on D, and an augment comes with the skill it requires.
  - Dead pack members respawn after 0.9 s, so kill effects keep firing.
  - **No cooldowns in the Lab:** both the client knight and the private server arena bypass skill/spell cooldowns, including charges and cast-triggered bursts. Normal game arenas keep their cooldown checks.
  - **자동 시전** presses the item's key at the nearest enemy every 350 ms. Movement and recast sequences still follow the skill's normal behavior.
  - Classic spells: heal and barrier are applied on the client. Ignite, exhaust and smite go to the server as `spellCasts`.

## Trigger situations (`codexScenario.js`)

Some effects only appear under a condition. `scenarioFor` builds that condition from the description text and from `OVERRIDES`. Open **훈련장 상황** over the map to change these conditions.

| Key | What the training ground does |
| --- | --- |
| `lowHp: ratio` | keeps the knight's health at that ratio (heals show, then it is clamped back) |
| `nearDeath` | starts at 6% health (causalKnot; 처음부터 resets its once-per-run use) |
| `enemyLowHp: ratio` | enemies spawn at that share of their health |
| `crowd` | a pack of 7 instead of 4 |
| `boss` | adds a `swordsaint` |
| `far` | every other enemy stands about 520 away |
| `frozen` | enemies stay where they spawn (training dummies) |
| `levelUp` | a level-up every 3 s (nova bursts with it) |
| `bigHit` | maximum health 60, so single hits are large |
| `shooters` | every other pack member is a `lantern` that shoots (any description mentioning 투사체 turns it on) |
| `spells: [...]` | puts these spells on the bar and auto-casts them |

**When adding or changing a skill, spell or augment:**
1. Open it in its tab and check that its effect shows.
2. If it needs a condition the description regex does not catch, add an `OVERRIDES` entry.
3. If it needs a condition that does not exist yet, add a new `SITUATIONS` key. Wire it through `setupFrom` in `CodexLab.js` and `cleanSetup`/`spawnPack` in `lab.js`.

## Editing names and tooltips

In the local Lab, open a monster, skill, spell, or augment and click the pencil next to its name. Press Enter or click **이름 저장** to save, and press Esc to cancel. The new name is saved in the game source. A legacy skill acquisition card (`learn_…`) shares its name with the skill it grants.

Turning off 실제 예시 also hides the 훈련장 상황 and 통계 panels. In an opened monster, click its summary in the side panel to edit `ENEMY_SUMMARY` the same way; a boss's 보스 패턴 descriptions are edited the same way, one per pattern. In an opened skill/spell/augment, click the description in the side panel to edit it. Shift+Enter inserts a line break, ⌘B (Ctrl+B) wraps the selection in `{text=…}` (white bold) or unwraps it when it is already bold, and Enter saves the text with its line breaks in the source literal (`gameRules.js` for augments and classic spells/skills, `skillBook.js` for the newer abilities). Esc cancels. Use `{atk=150%}` or `({atk=150%})` (and `{sword=}` for sword-damage changes, `{damage=}` for general/skill damage changes, `{damage_minus=40%}` for dealt-damage reductions, `{hp=}`, `{shield=}`, `{cd=}`, `{crit=}`, `{speed=}`, `{slow=}`, `{spin=}`; `{speed=}` is the player's own movement, `{slow=}` is a slow on enemies or projectiles) to render a single-color pixel stat icon paired with bold smaller numbers (including enclosing parentheses when wrapped) across tooltips, cards, and the Lab; the description editor provides insert/wrap toolbar buttons and a live preview. These are the user's own edits: keep them, follow them when touching that item, and include them in commits.

## Editing coefficients

In an opened monster, edit health, speed, XP, contact damage, and radius in **능력치 · 피격 통계**. Enter or leaving the field saves directly to the type's definition in `enemies.js` or `bestiary.js`. Esc restores the last saved value. Combat uses the updated stats after the backend restarts.

Below them, **세부 수치** lists the type's entry in `THEME_TUNING` (`backend/src/game/bestiary.js`): blade length/width/offset, spin speed, attack reach, timings and damage (`PUT /lab/types/:type` with `{key, value, tune: true}`). `150*DEG` literals show as `spreadDeg: 150`; labels live in `TUNE_LABELS` (`EnemyLab.js`), and an unlabeled key shows as-is. The spinner, swordsaint, duelist and bladedancer read their blade and attack numbers from it, and the server sends the spinner's blade size as `spinBlade`. When moving another enemy's hard-coded numbers into the Lab, add a `THEME_TUNING` entry and read it in the AI at use time.

The 계수 fold in an opened skill/spell/augment lists numeric fields, numeric array entries, and degree values written as `number*R` inside that item's source literal (`GET /lab/coeffs/:id?section=`, `PUT /lab/coeffs/:id` with `{section, index, value}`), skipping card-only `preview` sketches. Enter writes the number straight into `gameRules.js`/`skillBook.js`. Entries built with `U()`/`T()`/`X()`/`C()`/`Cx()` helpers are found too. Server-side effects apply after the backend restarts. The Lab still bypasses cooldowns during training. Tooltip numbers are separate text and must be matched by hand.

- Augment-only numbers live in the augment's `vals:{...}` and are read through `AUGMENT_VALS` in `modifiers()` (`v(id).key`, `cut(id)` for stacking cooldown cuts). When adding an augment or moving a hard-coded constant, put it in `vals` so the Lab can edit it.
- Every cooldown reduction is `cooldownCut` (`.2` = 20% shorter, matching the tooltip's “20% 감소”), in augment `vals` and in skill `patch` alike; a stacking augment applies it once per stack. Don't add multiplier-style cooldown keys.
- Engine code (`skillEngine.js`, `enemies.js`, `progression.js`, `skills.js`, `skillCasts.js`, `frameUpdater.js`, `mapdraw.js`) reads these through `AUGMENT_VALS.<id>.<key>` at use time; never copy a val into a module-level constant. Only `turretCommand` (no number) and the unimplemented `combo2` have no coefficients.
- Shared plumbing stays in code: the tip-zone fraction `.3` (tip, critTip, quake, tipWatch) and the 600 ms echo delay (echoArt, timeSplitter).

## Card icons and effect previews

- Lab skill and spell cards reuse loadout icons. Augment cards show their names, descriptions, tiers, and synergy tags without individual augment icons.
- Use the fullscreen training ground to demonstrate effects with real combat code. Skip bespoke card animations.
- The standalone feedback page still uses `codexPreview.js`. It and the shared `codexCatalog.js` are CommonJS modules. Spread and array destructuring can introduce Babel helpers that break the production build. `shared-modules.test.js` guards this.

## The user's memos

| Tab | Saved to | Shape |
| --- | --- | --- |
| 몬스터 | `ENEMY_NOTES.json` (repo root, `ENEMY_NOTES_FILE` overrides) | `{type: {text, status, updatedAt}}`; 변칙 개체 메모는 바탕 적과 섞이지 않게 `variant:<id>` 키(예: `variant:fire`), status `note` / `todo` / `done`; empty text removes the entry |
| 스킬/주문/증강 | `tools/feedback/feedback.json` (`SKILL_FEEDBACK_FILE` overrides) | `{id: {text, at}}`; an older entry's `verdict` is kept |
| 새 아이디어 (every tab) | `LAB_IDEAS.json` (`LAB_IDEAS_FILE` overrides) | `[{tab, text, at}]`; added with the bottom-right **+** button or ⌘+= (works inside other fields; Enter saves, Esc closes, focus returns to the previous field) (`IdeaMemo` in `EnemyLab.js`). Handling: [MEMO.md](MEMO.md) |
| 증강 아이디어 | `AUGMENT_IDEAS.json` (`AUGMENT_IDEAS_FILE` overrides) | `[{id, source, group, name, effect, tier?, intent?, status?, feedback?, reviewed?, updatedAt?}]` (`intent`: 기획 의도, 카드와 상세 화면에 “노림수”로 표시). Opening a draft fullscreen saves `reviewed: true` and displays **✓ 열람 완료** on its card. `status` remains `review` (default) / `apply` / `hold`. Handling: [MEMO.md](MEMO.md) |
| 증강 시너지 태그 | `LAB_SYNERGIES.json` (`LAB_SYNERGIES_FILE` overrides) | `{custom: [{id, name, description, color, createdAt, updatedAt?}], assign: {augmentId: [synergyId, ...]}}`; tag-only synergy groups & per-augment assignments edited in the 증강 tab |

- **Lab 메모 확인·수정:** `/lab-check`, `$lab-check`, 자연어 요청에는 [lab-check 스킬](../.agents/skills/lab-check/SKILL.md)을 따른다.
- **Enemy notes ready:** follow [enemy-lab-workflow](../.agents/skills/enemy-lab-workflow/SKILL.md).
  - Apply every `todo` entry (and any `note` that clearly asks for a change) to `bestiary.js`/`enemies.js` and the art in `mapdraw.js`/`enemyArt.js`.
  - Update the tests and `ENEMIES.md`.
- **Skill feedback ready:** follow [feedback-workflow](../.agents/skills/feedback-workflow/SKILL.md).
  - Apply each text. If it removes something, also remove the augments and combos that depend on it.
  - Update the tests and `AUGMENT.md`.
- 완료한 Lab 메모는 [수정 후 삭제](MEMO.md#수정-후-삭제) 기준에 따라 정리한다.

## New content

- **New enemy:** add it to `ENEMY_NAMES`/`ENEMY_SUMMARY` and `ENEMIES.md`. The 몬스터 tab lists every non-part type in `TYPES` automatically.
- **New skill, spell or augment:** complete the following Lab registration steps:
  1. 스킬·주문 목록은 게임 아이콘을 재사용한다. 증강 목록에는 개별 증강 아이콘을 넣지 않는다. `?lab&tab=skill|spell|augment&item=<id>`의 전체화면 훈련장에서 실제 전투 코드로 시연하고, 발동 조건은 `codexScenario.js`에 설정한다. 목록용 컷신은 추가하지 않는다.
  2. Put numbers in the item definition (`gameRules.js`/`skillBook.js`, `vals` for augments) rather than hard-coding them in the engine so Lab coefficient editing works.
  3. For augments, add the id to `TAGS` in `frontend/src/augmentGroups.js` (otherwise it displays as `미분류`), and add it in weak-to-strong order to `UPGRADES` if it is a tier of an existing augment.
  4. Follow [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md) for player-facing descriptions.

## Verifying Lab changes

- [공통 검증 규칙](../AGENTS.md#코드-변경과-검증)에 따라 테스트와 화면 확인은 명시 요청 시에만 한다. 서버가 이미 떠 있다면 그대로 사용한다(`:3000`, `frontend-dev` in `.claude/launch.json`).
- A hidden or background browser pane throttles `requestAnimationFrame`, so screenshots of the arena can be stale or black. In that case, check the data instead, for example the `/lab/codex/:id/step` responses (`skillZones`, `attackHits`, `attack`).
