# tools — 도구·스크립트

자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.
찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.

| 파일 | 줄 | 역할 | 주요 심볼 |
|---|---|---|---|
| [../scripts/chatgpt-batch.sh](../scripts/chatgpt-batch.sh) | 31 | 디버깅 Chrome(9222) 실행·ChatGPT 탭 열기·일괄 이미지 생성 실행 |  |
| [../scripts/codex-usage.js](../scripts/codex-usage.js) | 155 | Codex 로컬 토큰 기록을 이 저장소와 원래 사용자 턴별로 합산 | `parseDate` `isProjectDirectory` `summarize` `collect` `groupBy` `printRow` `main` |
| [../scripts/deploy.js](../scripts/deploy.js) | 207 | release 브랜치 배포 전 점검·푸시·배포 사이트 확인 | `fail` `run` `out` `freePort` `fetchText` `mainChunk` `checkLobby` `assembleImage` `startImage` `check` `verify` |
| [../scripts/dev.sh](../scripts/dev.sh) | 24 | 백엔드 watch(8080)와 프론트 dev 서버(3000) 동시 실행 |  |
| [../scripts/gemini-batch.sh](../scripts/gemini-batch.sh) | 77 | 디버깅 Chrome(9222) 실행·Gemini 탭 열기·일괄 이미지 생성 실행 |  |
| [../scripts/reset-scoreboard.js](../scripts/reset-scoreboard.js) | 131 | 운영 스코어보드 점수 보관·순위 내림 초기화 CLI | `loadUri` `publicScores` `verifyTarget` `resetScores` `main` |
| [../scripts/run-logged.js](../scripts/run-logged.js) | 173 | 프런트 빌드·Git 푸시의 원본 로그 저장과 결과 요약 | `buildFrontend` `runLogged` `sleepSync` `isProcessAlive` `readLockInfo` `isLockStale` `withFileLock` `readLog` |
| [art-catalog/bossEliteAnimations.js](art-catalog/bossEliteAnimations.js) | 415 | 보스·정예 32종의 동작별 프레임·재생 시간 매핑 테이블(enemyMotion.js 기준) | `CHARACTER_EXTRA_SHEETS` `BOSS_ELITE_ANIMATIONS` `loopAnim` `holdAnim` `timelineAnim` `evenSteps` |
| [art-catalog/build.js](art-catalog/build.js) | 431 | 보스·정예·몬스터·적 이펙트·스킬/증강 아트 카탈로그 JSON 생성 스크립트 | `readPngSize` `parseSheetArtFile` `parseDrawSpritesStatic` `parseCodeMotions` `buildManifestIndex` `enrichSheet` `classifyAnimationStatus` `findRelatedEffects` `buildCharacterList` `countBy` `buildEffectsCatalogs` `writeJson` … |
| [art-catalog/monsterAnimations.js](art-catalog/monsterAnimations.js) | 491 | 일반 몬스터·파츠 54종의 동작별 프레임·재생 시간 매핑 테이블(enemyMotion.js 기준) | `MONSTER_EXTRA_SHEETS` `PART_IDS` `MONSTER_ANIMATIONS` |
| [codeindex/build.js](codeindex/build.js) | 122 | 디렉터리별 INDEX.md 코드 맵 생성·검사 CLI | `tracked` `symbols` `collect` `render` |
| [codeindex/descriptions.json](codeindex/descriptions.json) | 237 | 코드 맵의 파일별 한 줄 설명 원본 |  |
| [codeindex/find.js](codeindex/find.js) | 81 | 심볼·id 조회 CLI: 정의(+앞뒤 몇 줄)와 사용처를 길이 제한해 출력 | `grep` `isDefinition` `lines` |
| [desc-audit/audit.js](desc-audit/audit.js) | 169 | 플레이어용 설명 전수 점검 CLI: 툴팁 링크·수치 아이콘·문장 규칙·동작 코드 유무를 검사해 docs/DESCRIPTION_AUDIT_ENTRIES.md 생성 | `entries` `check` `implScan` |
| [effect-images/app.js](effect-images/app.js) | 494 | 효과 이미지 제작실 웹 UI 클라이언트 스크립트 | `currentItem` `dimensions` `showToast` `updateCopyButtons` `filteredItems` `renderList` `selectItem` `updateNavigation` `applyFilters` `renderProcessedResult` `renderDetail` `moveSelection` … |
| [effect-images/background.js](effect-images/background.js) | 127 | 이미지 테두리 배경색 플러드필 제거(투명화) 함수 | `keyOutBackground` |
| [effect-images/batch-common.js](effect-images/batch-common.js) | 859 | ChatGPT·Gemini 일괄 생성 공통 인자·매니페스트 처리 | `REPO_ROOT` `PLAN_DIR` `SOURCES_DIR` `parseArgs` `attachmentPaths` `sleep` `askTerminal` `writeNormalizedPng` `findVisibleLocator` `fetchImageInPage` `runBatch` |
| [effect-images/blasts.html](effect-images/blasts.html) | 282 |  |  |
| [effect-images/chatgpt-batch.js](effect-images/chatgpt-batch.js) | 688 | ChatGPT 웹 자동화로 효과 이미지 일괄 생성 CLI | `printHelp` `ensureReadyForPrompt` `countAttachmentsInComposer` `waitForAttachmentCount` `waitForAttachmentPreview` `focusComposer` `readComposerText` `clearComposer` `pasteImageIntoComposer` `dropImageOntoComposer` `attachReferenceImages` `fillPrompt` … |
| [effect-images/gemini-batch.js](effect-images/gemini-batch.js) | 664 | Gemini 웹 자동화로 효과 이미지 일괄 생성 CLI | `captureGeneratedImage` `readImagePixels` `saveCapture` `ensureReadyForPrompt` `clearComposer` `attachImages` `fillPrompt` `readAttachmentState` `readComposerText` |
| [effect-images/index.html](effect-images/index.html) | 139 | 효과 이미지 제작실 웹 UI 페이지 골격 |  |
| [effect-images/originals.js](effect-images/originals.js) | 51 | 효과 이미지 원본 파일 경로 안전 조회 | `originalPath` `attachmentPath` `allowedFile` |
| [effect-images/package.json](effect-images/package.json) | 17 | 효과 이미지 도구 패키지 정의와 실행 스크립트 |  |
| [effect-images/server.js](effect-images/server.js) | 233 | 효과 이미지 제작실 로컬 HTTP 서버(목록·원본·계획) | `createServer` `readProcessingRecords` `restoreProcessing` `send` `safeFileResponse` |
| [feedback/feedback.json](feedback/feedback.json) | 6 | 스킬·증강 피드백 저장 데이터(항목별 메모) |  |
| [feedback/index.html](feedback/index.html) | 106 | 스킬·증강 피드백 입력 웹 페이지(포트 3002) |  |
| [feedback/server.js](feedback/server.js) | 39 | 스킬·증강 피드백 페이지 HTTP 서버와 저장 API | `catalog` |
| [memo/pending.js](memo/pending.js) | 94 | 미반영 메모 목록을 모든 출처에서 뽑는 읽기 전용 CLI | `readJson` `readJsonl` |
| [pixel/pixel.py](pixel/pixel.py) | 575 | 픽셀 어셋 파이프라인 CLI: 원본 등록·Fixer 가공·규격 검사·미리보기·Aseprite 왕복 |  |
| [pixel/sheet-to-aseprite.lua](pixel/sheet-to-aseprite.lua) | 22 | 가로 PNG 시트를 프레임·재생 시간이 있는 .aseprite로 만드는 Aseprite 스크립트 |  |
| [stats/clientLoader.js](stats/clientLoader.js) | 15 | Node에서 frontend/src ES 모듈(skills.js 등)을 Babel로 변환해 require |  |
| [stats/dummy-dps.js](stats/dummy-dps.js) | 60 | 구형 PvE 더미 DPS 비교(고정 2스킬+1주문, poses 없음; kit-dps.js로 대체) | `measure` |
| [stats/kit-dps.js](stats/kit-dps.js) | 217 | 실제 클라이언트 스킬 엔진으로 PvE 빌드(획득 카드 포함 4스킬+2주문)의 서버 더미 DPS 측정 | `measure` `kitOf` `buildRun` |
| [stats/report.js](stats/report.js) | 169 | 플레이어 통계 리포트 출력 CLI(runs 컬렉션·로그) | `loadUri` `loadRuns` `report` |
| [stats/wave-share-lv10-dmg04.json](stats/wave-share-lv10-dmg04.json) | 136 |  |  |
| [stats/wave-share-lv10.json](stats/wave-share-lv10.json) | 136 |  |  |
| [stats/wave-share.js](stats/wave-share.js) | 118 |  | `run` |
| [synergy-sim/report.js](synergy-sim/report.js) | 17 | 시너지 모의 추첨 결과를 현재 필요 개수 기준 보스별 도달률·50% 지점으로 요약 |  |
| [synergy-sim/run.js](synergy-sim/run.js) | 347 | 시너지 모의 추첨: 보스 진입 16/25/35개 시점 시너지 보유 장수 분포(pick·target35 모드, out/*.jsonl) | `patch` `cached` `cardWeight` `pickRegular` `fastDraw` `fastLearn` `find` `replace` `createRules` `initialize` `pick` `kit` … |

- **테스트**: `effect-images/server.test.js`
- **스타일**: `effect-images/style.css`
- **pixel/anim-audit/** (3개): 
