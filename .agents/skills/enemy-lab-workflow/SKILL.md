---
name: enemy-lab-workflow
description: >-
  Use this skill when the user says enemy notes are ready, asks to apply fixes
  from ENEMY_NOTES.json, or adds/modifies enemy types, AI, or enemy art.
---

# Enemy Lab & Bestiary Workflow

Follow this procedure when applying enemy fix notes or adding/updating enemies in Tourne-Sabre. Read [LAB.md](../../../LAB.md) first for how the Lab (도감) is built and where its files live.

몬스터 설계 단계에서 몸체·무기·투사체·이펙트·아이콘·애니메이션 필요 여부를 확인합니다. 기존 그림이나 국소 수정으로 충분하면 재사용 판단을 기록하고, 부족한 스프라이트는 구현 완료 전에 [공통 체크리스트](../../../IMAGE_PROCESSING_WORKFLOW.md#새-콘텐츠의-스프라이트-등록)에 따라 등록합니다. 사용자가 원본을 제공해 가공을 마칠 때까지 대기 상태로 두며, 명시적 요청 없이 ImageGen을 호출하지 않습니다.

## 1. Read Enemy Notes

1. Read `ENEMY_NOTES.json` at the repository root (`{type: {text, status, updatedAt}}`, where `status` is `note`, `todo`, or `done`).
2. Identify every `todo` entry and any `note` entry that clearly requests a change.
3. For `/lab-check` or any Lab memo check/fix request, follow `../lab-check/SKILL.md`: delete verified completed `done` entries, including entries completed during this run. Do not leave completed memos for a later cleanup.
4. **Preserve unresolved user text and concurrent edits. A Lab memo check/fix request authorizes deletion of verified completed enemy memos without separate confirmation.**

## 2. Apply Changes

1. Update enemy stats, behavior, and AI in `backend/src/game/bestiary.js` and `backend/src/game/enemies.js`.
2. Update enemy rendering/art in `frontend/src/mapdraw.js` and `frontend/src/enemyArt.js`.
3. When adding a new enemy type:
   - Add it to `ENEMY_NAMES` and `ENEMY_SUMMARY` in `frontend/src/enemyNames.js`.
   - Document it in `ENEMIES.md`.
   - Note that Enemy Lab (`http://localhost:3000/?lab` or `http://localhost:3001/?lab`, with `&enemy=<type>`) lists every non-part type from `TYPES` automatically.
4. Update `ENEMIES.md` for any behavior/stat changes.

## 3. Update Status, Tests, & Play Build

1. After implementation and verification, delete the completed `done` entries from `ENEMY_NOTES.json`, including those completed now. Re-read the file before writing and preserve entries edited by the user during the run.
2. Run backend tests: `npm test --prefix backend` (note: use `ENEMY_NOTES_FILE` env override in tests rather than touching root `ENEMY_NOTES.json`).
3. Run frontend tests: `CI=true npm test --prefix frontend -- --watchAll=false`
4. Rebuild the `:3001` play build: `npm run build --prefix frontend`
5. Verify the enemy in Enemy Lab (`?lab`) with the backend running before calling it done.
