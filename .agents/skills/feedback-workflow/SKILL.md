---
name: feedback-workflow
description: >-
  Use this skill when the user says skill/augment feedback is ready, asks to
  apply entries from tools/feedback/feedback.json, or adds/modifies skills,
  spells, augments, or their feedback UI previews.
---

# Skill & Augment Feedback Workflow

Follow this procedure when applying user feedback or updating skills, spells, and augments in Tourne-Sabre. Read [LAB.md](../../../LAB.md) first for how the Lab (도감) is built and where its files live.

스킬·주문·증강 설계 단계에서 무기·투사체·이펙트·아이콘·애니메이션 필요 여부를 확인합니다. 기존 그림이나 국소 수정으로 충분하면 재사용 판단을 기록하고, 부족한 스프라이트는 구현 완료 전에 [공통 체크리스트](../../../IMAGE_PROCESSING_WORKFLOW.md#새-콘텐츠의-스프라이트-등록)에 따라 등록합니다. 사용자가 원본을 제공해 가공을 마칠 때까지 대기 상태로 두며, 명시적 요청 없이 ImageGen을 호출하지 않습니다.

## 1. Read Feedback Without Modifying It

1. Read `tools/feedback/feedback.json` (`{id: {text, at}}`, older entries may also have `verdict`).
2. **Delete entries once they are applied and verified** (MEMO.md “수정 후 삭제”); no need to ask. Keep partial, unclear or user-edited entries verbatim, and list the deleted ones in your report.

## 2. Apply Changes

1. Update shared rules and definitions in `frontend/src/gameRules.js` and `frontend/src/skillBook.js` (plus `backend/src/game/skillEngine.js` / `progression.js` as needed).
2. If feedback asks to remove a skill or spell, also remove any augments and combos that depend on it.
3. When writing or editing a skill, spell, or augment description, follow the [player-facing description rules](../../../AGENTS.md#skill-spell-and-augment-descriptions).
4. When adding `fx` fields or new abilities, keep the animated card preview in `frontend/src/codexPreview.js` (and `ORIGINAL` sketches in `frontend/src/codexCatalog.js` if applicable) in step. Both the Lab codex tabs and `tools/feedback` use them. If an effect only shows under a condition (low health, kills, a boss…), add it to `OVERRIDES` in `frontend/src/codexScenario.js` so the Lab training ground builds that situation.
5. Update `AUGMENT.md` to reflect rule/augment changes.

## 3. Verify & Rebuild Play Build

1. Run frontend tests: `CI=true npm test --prefix frontend -- --watchAll=false`
2. Run backend tests: `npm test --prefix backend`
3. Rebuild the `:3001` play build: `npm run build --prefix frontend`
4. To preview locally: the Lab codex tabs (`http://localhost:3000/?lab&tab=skill|spell|augment`, needs the backend) show each item live in the real engine, and `node tools/feedback/server.js` (`http://localhost:3002`) shows the card list only. Both save to the same `tools/feedback/feedback.json`.
