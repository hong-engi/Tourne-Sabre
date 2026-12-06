# 운영 스크립트 (통계 · 스코어보드)

## Player statistics (플레이어 통계)

브라우저에서 실행한 솔로 런은 끝날 때 Worker의 플레이 로그 요약을 `POST /scores`(`backend/src/routes/scores.js`)로 제출해 운영 스코어보드와 아래 플레이어 통계에 들어간다. 서버는 필드·XP 속도·제출 빈도를 검사하지만 클라이언트 값이므로 조작을 완전히 막지는 못한다. 브라우저 제출 런은 `stats.client = "browser"`로 구분한다. 2026-12-05부터 v0.5.6 배포 전까지 끝난 런은 저장되지 않았다.

“통계 뽑아줘”, “플레이어 통계”, “요즘 사람들 몇 판 했어?”, “증강 픽률 보여줘”처럼 실제 플레이 기록을 물으면 `tools/stats/report.js`를 실행한다. 데이터는 production의 MongoDB Atlas `tourne_sabre.runs` 컬렉션이다(한 판 = 문서 하나, `backend/src/db/runStore.js`가 판이 끝날 때 저장).

- 실행: `node tools/stats/report.js` → `output/stats/report-<날짜>.md`. 옵션: `--days 7`(최근 N일), `--board pve|easy|pvp`, `--stdout`, `--out <file>`, `--from-jsonl backend/logs/play/index.jsonl`(DB 없이 로컬 플레이 로그로).
- 먼저 `cd backend && npm ci`가 되어 있어야 한다(mongoose 사용).
- 접속 정보: 환경 변수 `MONGODB_URI` 또는 gitignored `.env.local`(저장소 루트나 `backend/`)의 `MONGODB_URI=...` 한 줄. 연결 문자열은 비밀번호를 포함하므로 커밋·메모리·채팅에 쓰지 않는다. 없으면 사용자에게 `.env.local`에 넣어 달라고 한다.
- 접속이 막히면(`querySrv ENOTFOUND`, 타임아웃) 클라우드 세션의 네트워크가 `*.mongodb.net`을 막은 것이다. 결과를 지어내지 말고 그대로 알린다.
- 스크립트는 읽기만 한다. `runs`를 수정·삭제하지 않는다.
- 보고: 리포트 파일을 전달하고, 대화에서는 눈에 띄는 것 3~5개만 짧게 요약한다(판 수 변화, 많이 죽는 위협도와 피해 출처, 픽률이나 점수 지수가 튀는 증강, 안 쓰이는 스킬·증강). 판 수가 적으면 그렇다고 밝힌다. 리포트 파일은 요청이 없으면 커밋하지 않는다.
- 새로운 집계가 필요하면 `report.js`에 섹션을 추가한다. 문서 필드: `board`, `name`, `score`(=최종 XP), `lv`, `peakThreat`, `durationSec`, `kills`, `bosses`, `died`, `reason`, `easy`, `visitedPvp`, `augments`, `loadout`, `spells`, `startedAt`, `endedAt`, `stats`(플레이 로그 요약 전체: `takenBySource`, `spellsCast`, `killsByThreat`, `danger` 등).

## 플레이어 리뷰

배포판 리뷰는 Atlas `tourne_sabre.reviews` 컬렉션(`backend/src/db/reviewStore.js`, 라우트 `backend/src/routes/reviews.js`)에 쌓이고, DB가 없으면 `backend/logs/reviews.jsonl`에 쌓인다. 문서: `text`, `category`(bug|balance|idea|other), `nickname`, `deviceId`, `ipHash`(원본 IP 아님), `version`, `run`, `userAgent`, `createdAt`, `status`(new|read).

- 가져오기: `node tools/reviews/pull.js` → `tools/reviews/reviews.json`(gitignore) 병합과 요약 출력. 옵션: `--all`(읽은 것 포함), `--since <ISO>`, `--mark-read`(가져온 것을 Atlas에서 read로 표시). 접속 정보는 통계와 같다(`MONGODB_URI`, `.env.local`).
- 남용 방지: 10자 이상, 같은 기기에서 같은 글 중복 제출 거절. 제출 간격·하루 건수 제한은 없다.

## Scoreboard reset (스코어보드 초기화)

“스코어보드 초기화” 요청 시 `scripts/reset-scoreboard.js`를 실행한다.

- 미리보기: `node scripts/reset-scoreboard.js` (일반 · 하드 · 슈퍼하드 · 지옥 · PvP 건수 확인)
- 실제 적용: `node scripts/reset-scoreboard.js --apply` (기존 점수를 보관 처리하고 Render의 기존 순위를 내림)
- 접속 정보: `tools/stats/.env.local`에 운영 Atlas의 `MONGODB_URI=mongodb+srv://...` 설정 필요 (gitignored).
