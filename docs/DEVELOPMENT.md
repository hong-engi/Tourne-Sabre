# 개발 작업 참고

명령은 저장소 루트에서 실행한다. [공통 검증 범위](../AGENTS.md#코드-변경과-검증)에 따라 맡은 작업에 필요한 절을 참고한다.

## 코드 스타일

- JavaScript를 쓴다. 프런트엔드는 ES 모듈 import, 백엔드는 CommonJS를 사용한다. 들여쓰기는 주변 코드에 맞추고, 컴포넌트·클래스는 PascalCase, 함수·변수는 camelCase를 쓴다. `sw_angle` 같은 기존 API 필드명을 유지하고 변경 범위를 좁게 잡는다. ESLint 설정은 `react-app`, `react-app/jest`이며 별도 포매터는 없다.
- 주석은 숨은 제약, 미묘한 불변식, 브라우저·플랫폼 우회, 밸런스·UX 이유처럼 코드만으로 알기 어려운 배경을 기록하는 데 쓴다. 코드 설명, 이름 반복, 작업·이슈 번호, 변경 내역은 커밋 메시지나 기존 기록 방식을 사용한다. 수정한 파일의 불필요한 주석은 정리한다.
- 코드 색인에서 심볼을 고른 뒤 `rg -n '<심볼>' <파일> | cut -c1-200` 등으로 위치를 좁힌다. 생성된 색인은 직접 편집하지 않는다. `node tools/codeindex/build.js --check`로 설명이 빠진 파일을 확인한다. 공유 진행 규칙은 `frontend/src/gameRules.js`에 둔다.

## 테스트

- 테스트는 **깨지면 플레이가 망가지는데 화면만 봐서는 알아차리기 어려운 불변식**만 지킨다. 새 테스트는 아래 대상에 해당하거나 사용자가 요청할 때만 만들고, 기존 시나리오에 검증을 더해 충분하면 그 테스트를 고친다.
  - 대상: 일시정지·재개 시 모든 타이머(쿨타임, 상태이상, 스킬 장판, 적 패턴)가 함께 멈추고 이어지는지 / 저장·이어하기와 튜토리얼 단계 복원 / 화면 코드와 엔진(Worker)이 주고받는 상태 형식 / 이동·충돌·넉백 물리에서 NaN·무한대·관통·폭주가 없는지 / 피해·회복 계산이 0 이하·NaN이 되지 않는지, 중복 적용되지 않는지 / 키 입력(한글 자판의 물리 `KeyboardEvent.code` 포함)과 포커스 / 실제로 깨진 적이 있는 버그의 재발 방지.
  - 만들지 않는다: 플레이어에게 보이는 문구를 그대로 비교하는 검사 / 밸런스 수치(피해 배율, 확률, 쿨타임, 지속시간, 체력)를 박아 두는 검사 / 적·보스 패턴의 공격 횟수·주기·순서 / CSS 클래스, DOM 구조, 강조 표시 개수 / 증강·스킬 하나하나의 효과 확인 / 렌더러 호출 순서·캔버스 그리기 세부.
  - 수치가 관련되면 값 자체 대신 관계를 검사한다. 예: "증강을 얻으면 피해가 늘어난다", "멈춘 동안 남은 시간이 줄지 않는다". 문구가 필요하면 역할·라벨로 요소를 찾고 문장은 비교하지 않는다.
  - 기능을 바꿔 테스트가 깨지면, 위 대상에 속하는 테스트만 새 동작에 맞게 고치고 그 밖의 테스트는 지운다. 실패한 채로 두지 않는다.
- 프런트는 Jest + React Testing Library를 사용하며 `*.test.js`는 소스 옆에 둔다. 커버리지 기준은 없다. 입력 테스트는 한글 문자의 물리 `KeyboardEvent.code` 값을 다룬다.
- 실행 요청 시 프런트 1회는 `CI=true npm test --prefix frontend -- --watchAll=false`, 감시 모드는 `npm test --prefix frontend`, 백엔드는 `npm test --prefix backend`를 사용한다. 수동 플레이 검증을 요청받으면 관련 이동·전투·접속 끊김 동작을 확인해 보고한다.

## 로컬 개발과 버전

- 설치는 `npm ci --prefix frontend`, `npm ci --prefix backend`를 사용한다. react-scripts 4이므로 Node 18 이상에서 프런트 명령에 `NODE_OPTIONS=--openssl-legacy-provider`를 설정한다.
- 개발 서버(3000) 실행을 요청받으면 별도 지시가 없는 한 `npm run watch --prefix backend`와 `NODE_OPTIONS=--openssl-legacy-provider npm start --prefix frontend`를 함께 띄운다. `./scripts/dev.sh`로 두 서버(3000, 8080)를 인메모리 스코어보드로 실행할 수도 있다.
- `npm start --prefix backend`는 통합 서버를 띄운다(`PORT`, 기본 8080, `frontend/build/`가 있으면 함께 서빙). `npm run watch --prefix backend`의 `backend/src/supervisor.js`는 `backend/src`나 공유 `gameRules.js`·`bodyPhysics.js` 변경을 감지한다. 재시작은 서버 플레이어를 지우므로 `GET /map/player`가 비었을 때만 한다. 포트 변경 시 `frontend/src/apiConfig.js`와 `frontend/src/setupProxy.js`를 확인한다.
- 백엔드의 게임 상태는 인메모리다. MongoDB는 `MONGODB_URI`가 있을 때 스코어보드에만 쓰며 로컬 실행에는 필요 없다. 개인 연결 문자열은 gitignore된 `.env.local`에만 둔다.
- 로비 버전 표기의 출처는 `frontend/package.json`의 `version`이다(`frontend/.env` → `REACT_APP_VERSION` → `frontend/src/version.js`). `npm version <x.y.z> --no-git-tag-version --prefix frontend`로 `package.json`과 `package-lock.json`을 갱신한 뒤 다시 빌드한다.

## 커밋과 PR

- 푸시 전에 `git status`와 보낼 커밋의 파일 목록을 확인한다. 시크릿, `.env.local`, 추적 중인 `backend/node_modules/`와 다른 작업의 변경이 섞이지 않게 한다. `push-main`이 반환한 종료 코드와 요약을 확인한다.
- 커밋 제목은 설명적으로 쓴다. 한두 줄 오타는 다음 큰 변경과 함께 푸시해도 된다. PR에는 동작 변화, 관련 이슈, 수행한 검증, UI 변경 스크린샷을 적는다.

## 세션과 로그

- 긴 출력은 원본을 저장하고 오류 주변만 읽는다. 추가 내용은 저장본에서 검색한다. 실행 중인 빌드·배포·서브에이전트는 완료 신호를 우선 사용하고, 오류나 정체를 조사할 때 중간 로그를 본다. Agent Token Saver가 설치돼 있으면 `node_modules/.codex-tools/ats verify -- <명령>`으로 진단 원본을 저장할 수 있다.
- Claude Code에서 `.claude/settings.json`이 `node_modules`, `frontend/build`, `package-lock.json` 읽기를 막는 경우 필요한 정보는 `npm ls` 등으로 확인한다.
- 독립 작업으로 넘어가거나 자동 압축이 반복되며 진척이 없으면 결정 사항, 변경 파일, 남은 일을 넘겨 새 세션에서 시작한다. `/compact`에도 이 세 가지만 남긴다. 잘못된 방향으로 간 턴은 지원되는 환경에서 `/rewind`로 되돌린다.
