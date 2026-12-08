# backend/src — 백엔드 서버

자동 생성 파일이다. 설명은 `tools/codeindex/descriptions.json`에서 고치고 `node tools/codeindex/build.js`로 다시 만든다.
찾는 법: 아래에서 파일·심볼을 고른 뒤 `grep -n <심볼> <파일> | cut -c1-200`으로 줄을 찾고 그 근처만 읽는다.

게임 시뮬레이션은 [game/INDEX.md](game/INDEX.md).

| 파일 | 줄 | 역할 | 주요 심볼 |
|---|---|---|---|
| [app.js](app.js) | 100 | Express·Socket.IO 단일 포트 서버 생성과 부팅 진입점 | `createServer` `boot` |
| [db/itemdb.js](db/itemdb.js) | 115 | XP 픽업 아이템 인메모리 저장소와 WebSocket 변경 통지 | `setOnChange` `list` `get` `addSync` `updateSync` `removeSync` `clear` `seed` `getAll` `add` `remove` `update` … |
| [db/playerdb.js](db/playerdb.js) | 222 | 활성 아레나 플레이어 인메모리 저장소와 레코드 생성 | `get` `list` `listLiving` `addSync` `removeSync` `clear` `applyPhysicsCorrection` `getAll` `add` `remove` `removeAll` `getOne` … |
| [db/reviewStore.js](db/reviewStore.js) | 61 | 플레이어 리뷰 저장(MongoDB reviews 컬렉션, DB가 없으면 jsonl 파일) | `ReviewStore` `reviewStore` `Review` `constructor` |
| [db/runStore.js](db/runStore.js) | 217 | 종료된 런 저장(MongoDB 또는 메모리)·스코어보드 조회 | `RunStore` `runStore` `fromSummary` `publicRow` `BOARDS` `BOARD_STORAGE` `constructor` `connect` `record` `flush` `clear` |
| [models/item.js](models/item.js) | 12 | 아이템 Mongoose 스키마 정의 |  |
| [models/player.js](models/player.js) | 46 | 플레이어 Mongoose 스키마 정의(스탯·증강·스킬 필드) |  |
| [object.js](object.js) | 236 | 서버용 Player·Pos·Item 객체와 랜덤 ID 생성 | `Player` `Pos` `Item` |
| [routes/account.js](routes/account.js) | 585 | Google ID 토큰 확인, 계정 세션과 난이도별 개인 최고 XP 동기화 | `accountRoutes` `cookieToken` `tokenHash` `accountMetaState` `publicAccount` |
| [routes/lab.js](routes/lab.js) | 137 | 도감(Lab) API: 몬스터 시뮬·스탯·메모·피드백 라우트 |  |
| [routes/map.js](routes/map.js) | 164 | PvE 적·공격·주문·플레이어 상태 게임 API 라우트 |  |
| [routes/reviews.js](routes/reviews.js) | 86 | POST /reviews: 리뷰 검증·쿨다운·일일 한도, 접수 시 코인 1개 응답 | `createReviewsRouter` `CATEGORIES` `sanitizeRun` `clientIp` |
| [routes/scores.js](routes/scores.js) | 87 | POST /scores: 브라우저 솔로 런 요약 검증·제출 빈도 제한 후 스코어보드 저장 | `createScoresRouter` `checkSummary` `clientIp` |
| [supervisor.js](supervisor.js) | 70 | 백엔드 변경 감시, 아레나가 빌 때만 서버 재시작 | `relevant` `shouldRestart` `fetchPlayers` `supervise` `SHARED` `BACKEND` |

- **테스트**: `object.test.js`, `reviews.test.js`, `supervisor.test.js`
