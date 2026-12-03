# tools — 도구·스크립트

자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.
찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.

| 파일 | 줄 | 역할 | 주요 심볼 |
|---|---|---|---|
| [../scripts/deploy.js](../scripts/deploy.js) | 204 | release 브랜치 배포 전 점검·푸시·배포 사이트 확인 | `fail` `run` `out` `freePort` `fetchText` `mainChunk` `checkLobby` `assembleImage` `startImage` `check` `verify` |
| [../scripts/dev.sh](../scripts/dev.sh) | 20 | 백엔드 watch(8080)와 프론트 dev 서버(3000) 동시 실행 |  |
| [../scripts/reset-scoreboard.js](../scripts/reset-scoreboard.js) | 130 | 운영 스코어보드 점수 보관·순위 내림 초기화 CLI | `loadUri` `publicScores` `verifyTarget` `resetScores` `main` |
| [codeindex/build.js](codeindex/build.js) | 122 | 디렉터리별 INDEX.md 코드 맵 생성·검사 CLI | `tracked` `symbols` `collect` `render` |
| [codeindex/descriptions.json](codeindex/descriptions.json) | 149 | 코드 맵의 파일별 한 줄 설명 원본 |  |
| [codeindex/find.js](codeindex/find.js) | 81 | 심볼·id 조회 CLI: 정의(+앞뒤 몇 줄)와 사용처를 길이 제한해 출력 | `grep` `isDefinition` `lines` |
| [effect-images/app.js](effect-images/app.js) | 443 | 효과 이미지 제작실 웹 UI 클라이언트 스크립트 | `currentItem` `dimensions` `showToast` `updateCopyButtons` `filteredItems` `renderList` `selectItem` `updateNavigation` `applyFilters` `renderProcessedResult` `renderDetail` `moveSelection` … |
| [effect-images/background.js](effect-images/background.js) | 117 | 이미지 테두리 배경색 플러드필 제거(투명화) 함수 | `keyOutBackground` |
| [effect-images/batch-common.js](effect-images/batch-common.js) | 484 | ChatGPT·Gemini 일괄 생성 공통 인자·매니페스트 처리 | `REPO_ROOT` `PLAN_DIR` `SOURCES_DIR` `parseArgs` `attachmentPaths` `sleep` `askTerminal` `writeNormalizedPng` `findVisibleLocator` `fetchImageInPage` `runBatch` |
| [effect-images/chatgpt-batch.js](effect-images/chatgpt-batch.js) | 687 | ChatGPT 웹 자동화로 효과 이미지 일괄 생성 CLI | `printHelp` `ensureReadyForPrompt` `countAttachmentsInComposer` `waitForAttachmentCount` `waitForAttachmentPreview` `focusComposer` `readComposerText` `clearComposer` `pasteImageIntoComposer` `dropImageOntoComposer` `attachReferenceImages` `fillPrompt` … |
| [effect-images/gemini-batch.js](effect-images/gemini-batch.js) | 534 | Gemini 웹 자동화로 효과 이미지 일괄 생성 CLI | `captureGeneratedImage` `readImagePixels` `saveCapture` `ensureReadyForPrompt` `clearComposer` `attachImages` `fillPrompt` `readAttachmentState` `readComposerText` |
| [effect-images/index.html](effect-images/index.html) | 134 | 효과 이미지 제작실 웹 UI 페이지 골격 |  |
| [effect-images/originals.js](effect-images/originals.js) | 44 | 효과 이미지 원본 파일 경로 안전 조회 | `originalPath` `allowedFile` |
| [effect-images/package.json](effect-images/package.json) | 17 | 효과 이미지 도구 패키지 정의와 실행 스크립트 |  |
| [effect-images/server.js](effect-images/server.js) | 215 | 효과 이미지 제작실 로컬 HTTP 서버(목록·원본·계획) | `createServer` `readProcessingRecords` `restoreProcessing` `send` `safeFileResponse` |
| [feedback/feedback.json](feedback/feedback.json) | 30 | 스킬·증강 피드백 저장 데이터(항목별 메모) |  |
| [feedback/index.html](feedback/index.html) | 86 | 스킬·증강 피드백 입력 웹 페이지(포트 3002) |  |
| [feedback/server.js](feedback/server.js) | 39 | 스킬·증강 피드백 페이지 HTTP 서버와 저장 API | `catalog` |
| [memo/pending.js](memo/pending.js) | 85 | 미반영 메모 목록을 모든 출처에서 뽑는 읽기 전용 CLI | `readJson` `readJsonl` |
| [stats/report.js](stats/report.js) | 168 | 플레이어 통계 리포트 출력 CLI(runs 컬렉션·로그) | `loadUri` `loadRuns` `report` |

- **테스트**: `effect-images/server.test.js`
- **스타일**: `effect-images/style.css`
