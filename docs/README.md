# 문서 목록 (docs/)

공통 규칙과 작업별 진입점은 [AGENTS.md](../AGENTS.md)에 있다. 해당 작업의 문서로 바로 갈 수 있으면 이 목록은 건너뛴다. 문서를 추가·삭제하거나 용도를 바꾸면 이 목록을 갱신하고, 작업을 시작할 때 꼭 찾아야 하는 문서는 `AGENTS.md`에서 링크한다.

## 워크플로우·규칙

- [DEVELOPMENT.md](DEVELOPMENT.md): 코드 스타일, 테스트, 로컬 실행·버전, 커밋·PR, 세션·로그. 현재 작업에 해당하는 절을 읽는다.
- [버전 기록](../frontend/VERSION_HISTORY.md)은 게임 버전별 변경 사항을 담고 있으며, 로비 오른쪽 아래의 버전 번호를 눌러 확인할 수 있다.
- [LAB.md](LAB.md): Lab (도감) guide: tabs, files, routes, trigger situations, memo files. Read it before working on the Lab or the user's notes in it.
- [MEMO.md](MEMO.md): how to act on the user's memos — playtest voice/typed memos (`backend/logs/play/memos.jsonl` + screenshots) and Lab memos together. **When the user asks to fix, check or apply what they noted (“메모해 놓은 것 고쳐 줘”, “메모 확인”, “음성 메모 반영”), read `docs/MEMO.md` first and follow it.**
- [MEMO_HANDOFF.md](MEMO_HANDOFF.md): pending memos sorted on 2026-12-10 into per-session bundles (A: ready to implement, B: Web UI art, C: Gemini rework, D: decide with the user). Read only the assigned bundle; delete items as they are finished.
- [GEMINI_PROMPT.md](GEMINI_PROMPT.md): how to hand almost any work to Gemini web, including writing code from short snippets (what to include with snippets, 10-file attachment limit, `===== FILE:` bundles, prompt structure, output formats, checking answers). **The user wants as much work as possible offloaded to Gemini, coding included; read it before preparing any Gemini prompt or attachments, and when a task could be done that way, suggest it.**
- [SYNERGY_REVIEW.md](SYNERGY_REVIEW.md): 스킬·증강 시너지 점검 및 개편 설계 보고 규칙(스킬 1개씩 분리, 전체 증강 표 + 효과 설명 선행, 선 설계 보고 후 구현). **스킬/증강 시너지를 설명·검토·설계할 때 먼저 읽고 따른다.**
- [DESCRIPTION_STYLE.md](DESCRIPTION_STYLE.md): 스킬·주문·증강 툴팁 설명 문구 작성 규칙(문체·수치 표기·생략 기준). 설명을 쓰거나 고칠 때 따른다.
- [DESCRIPTION_AUDIT.md](DESCRIPTION_AUDIT.md): 2026-12-11 설명·툴팁 전수 점검 결과(고친 것, 결정 필요 항목). 항목별 표는 DESCRIPTION_AUDIT_ENTRIES.md, 재실행은 `node tools/desc-audit/audit.js --impl`.
- [AUGMENT_RULES.md](AUGMENT_RULES.md): 증강 제작·개편 주의사항(좁은 대상·드문 조건·등장 조건 누락·강제 조작·하위 호환·연쇄·미구현·폐기 방법, 등록 체크리스트). **증강을 새로 만들거나 고치기 전에 읽고 따른다.**
- [SUBAGENTS.md](SUBAGENTS.md): Claude Code·Codex별 서브에이전트 역할·모델 지정 및 파일 소유권 규칙.

## 게임 콘텐츠·기획

- [PVE_ROADMAP.md](PVE_ROADMAP.md): PvE progression, boss order, and enemy unlock/spawn design roadmap. **Read it whenever designing or changing the overall game flow, progression, boss order, or enemy spawn structure.**
- [FUN_DIRECTION.md](FUN_DIRECTION.md): 재미 분석과 강화 제안 F01~F18(서바이버라이크 hybrid 방향, 코드 대조 결과 포함). **보류 중. 재미·판 구조·메타 성장·클리어 도입을 논의할 때 먼저 읽는다.**
- [SYNERGY_THRESHOLD_HANDOFF.md](SYNERGY_THRESHOLD_HANDOFF.md): 시너지 필요 개수 조정의 진행 기록. 네 번째 보스 진입 시 최종 단계 50% 목표, 실제 플레이 표본, 모의 추첨 결과와 다음 검토 항목을 정리한다.
- [SYNERGY_TUNING_HANDOFF.md](SYNERGY_TUNING_HANDOFF.md): 시너지별 점검 절차(태그 기준·단계 효과 적용·모의 추첨 `tools/synergy-sim/`로 필요 개수 결정)와 현재 도달률 표, 새 세션용 프롬프트. **시너지 태그나 필요 개수를 손볼 때 먼저 읽는다.**
- [PVE_DPS_EXPERIMENT.md](PVE_DPS_EXPERIMENT.md): PvE 더미 DPS 실험의 실행 명령, 기준 결과, 제외 조건과 후속 실험 절차. **증강 성장이나 적 체력 배율을 다시 평가할 때 먼저 읽는다.**
- [ENEMIES.md](ENEMIES.md): implemented enemy & boss roster, threat scaling, patterns, and weaknesses (display names/summaries in `frontend/src/enemyNames.js`). **Read it whenever designing combat/augment mechanics that depend on enemy types or patterns.**
- [ENEMY_REDTEAM_AUDIT.md](ENEMY_REDTEAM_AUDIT.md): 2026-12 enemy red-team audit — telegraph/hitbox mismatches, missing effects, weak or redundant enemies, deflectable-shot review.
- [AUGMENT.md](AUGMENT.md): 현재 게임에 적용된 증강 총람(`gameRules.js`·`skillBook.js` 기준). 증강·스킬 규칙 변경 시 함께 갱신한다.
- [AUGMENT_PLAN.md](AUGMENT_PLAN.md): 증강 개편 계획 및 진행 중 결정 사항. 증강·레벨 보상 개편 논의 시 참고한다.

## 아트·이펙트·운영·배포

- [IMAGE_PROCESSING_WORKFLOW.md](IMAGE_PROCESSING_WORKFLOW.md): **이미지 제작 준비·가공·스프라이트 분할·게임 적용 요청 전에 읽는다. 기존 Web UI (`http://127.0.0.1:3003/`)를 기본 진입점으로 계속 사용하고, 항목별 레퍼런스·TXT·상태를 함께 관리한다. 기본은 사용자가 ChatGPT 웹에서 생성한 원본을 가져오고 에이전트가 가공하는 방식이다.**
- [PIXEL_ART_WORKFLOW.md](PIXEL_ART_WORKFLOW.md): guide for pixel asset generation, Fixer conversion, 16-color reduction, and direct pixel cleanup. Read it before creating or modifying pixel artwork. Order: user-provided source → Pixel Art Fixer → ≤16 colors → localized pixel cleanup → in-game validation.
- [EFFECT_DESIGN.md](EFFECT_DESIGN.md): combat, status, and hazard visual effect guidelines (including avoiding generic border auras around characters). **Read it whenever designing or changing visual effects.**
- [SKIN_DESIGN.md](SKIN_DESIGN.md): 스킨 6종의 검·갑옷·스킬 이펙트·검 특성 설계안과 검/갑옷 판매 구조. **스킨을 만들거나 바꿀 때 먼저 읽는다.**
- [EFFECT_IMAGE_PLAN.md](EFFECT_IMAGE_PLAN.md): 전투·스킬·주문·증강·적 이펙트 이미지 제작 목록 및 우선순위(`tools/effect-images/server.js`가 `/plan.md`로 직접 제공).
- [art-catalog/README.md](art-catalog/README.md): 보스·정예(`bosses-elites.json`), 일반 몬스터·파츠(`monsters.json`), 적 공격 이펙트(`enemy-effects.json`), 스킬·증강(`skills-augments.json`)의 시트·프레임·동작별 재생 시간 JSON 카탈로그(`node tools/art-catalog/build.js`로 갱신).
- [OPERATIONS.md](OPERATIONS.md): 플레이어 통계 조회(`tools/stats/report.js`) 및 스코어보드 초기화(`scripts/reset-scoreboard.js`) 절차.
- [DEPLOY.md](DEPLOY.md): production deployment guide (single-port server, `Dockerfile`, `render.yaml`, MongoDB Atlas, `MONGODB_URI` / `.env.local` handling), `scripts/deploy.js` 절차와 배포 사이트 점검 순서.
- `archive/`: 구현 완료·대체된 과거 기획서·초안·연구 로그 보관소.
