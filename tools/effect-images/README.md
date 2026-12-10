# Effect image planner UI

A small, dependency-free local viewer for `docs/EFFECT_IMAGE_PLAN.md` and the effect image plan data under `frontend/art-source/effect-image-plan/`.

## Run

From the repository root:

```sh
node tools/effect-images/server.js
```

Open <http://127.0.0.1:3003>. Set `EFFECT_IMAGES_PORT` to use another port. The server listens on loopback and serves the planner UI, plan Markdown, and manifest-selected assets.

## Use

- Search names, monster context, or source subjects; filter by priority and image type in the left rail. Open an item with its `#id` URL.
- Copy the displayed reference as PNG bytes, or download the exact PNG and prompt TXT.
- Use previous/next buttons in the sticky toolbar or the left/right arrow keys outside editable fields. Navigation follows the filtered list.
- The top-left image button copies the reference PNG. The sticky toolbar also copies the prompt without scrolling to its text panel.
- Click the reference image to view the full PNG in a separate tab.
- Animation entries with `animation_source` show the original sprite panel with separate PNG copy/download controls. Entries with `attach_reference: false` hide the style reference panel (attach the original sprite only), while `attach_order: "original-first"` entries instruct attaching the original first and the context reference second.

Clipboard image writing requires a browser that supports `ClipboardItem` for `image/png` and permits clipboard access. If it is unavailable or denied, the UI downloads the reference PNG and reports that clipboard copy did not succeed. Prompt copy selects the read-only text as a manual fallback.

## Check

새 목록 항목이나 수정한 항목은 등록을 마치기 전에 `node tools/effect-images/chatgpt-batch.js --check --only <ID1,ID2,...>`로 검사합니다. `--only`를 생략하면 기본 생성 대상인 `미제작` 항목을 검사합니다. 검사 실패 시 해당 ID와 오류를 출력하고 종료 코드 1을 반환합니다. ChatGPT·Gemini 배치를 실행할 때 첨부 경로가 잘못된 항목은 ID를 표시하고 건너뜁니다.

```sh
node --test tools/effect-images/server.test.js
node --check tools/effect-images/server.js
node --check tools/effect-images/app.js
```

Entries with a valid `processing` manifest record also show a processed-result panel. It previews the GIF and reports the actual frame and sheet geometry, and the download button serves the processed PNG. Both processed routes require the manifest's exact ID-based output and preview paths; originals remain available.

## ChatGPT 웹 배치 자동화 (`chatgpt-batch.js`)

`manifest.json`의 `미제작` 항목(`references/<ID>.png` + `prompts/<ID>.txt`)을 ChatGPT 웹에 순서대로 첨부·전송하고, 생성된 이미지를 `frontend/art-source/effect-image-plan/sources/<ID>.png`로 저장합니다.

`attachments: [{ path, label, description }]`가 있는 항목은 `frontend/art-source/effect-image-plan/attachments/`의 낱장 이미지를 목록 순서대로 모두 첨부하고, 참고판과 원본은 첨부하지 않습니다. 새 항목의 기본 방식입니다. Web UI는 낱장마다 설명과 복사·다운로드 버튼을 보여 줍니다. 프롬프트에는 장마다 `첨부 N (label): description` 줄이 그대로 있어야 하며, 없으면 `--check`와 배치가 그 항목을 거부합니다.

아래는 `attachments`가 없는 기존 항목의 방식입니다. `animation_source`가 있는 항목은 `manifest.json` 설정에 따라 첨부 방식이 달라집니다.
- `attach_reference: false`: 일러스트 원본 1장만 첨부합니다(타 캐릭터 스타일 참고 제외).
- `attach_order: "original-first"`: 일러스트 원본(1번) → 맥락 참고판(2번) 순서로 첨부합니다.
- 기본값(구형 항목): 참고판(1번) → 일러스트 원본(2번) 순서로 첨부합니다.

`--dry-run` 출력에서 각 항목의 실제 첨부 파일 목록과 순서를 확인할 수 있습니다.

최초 1회 설치:

```sh
npm install --prefix tools/effect-images
```

실행 예시:

```sh
# 1. 처리 대상 먼저 확인 (브라우저 실행 안 함)
node tools/effect-images/chatgpt-batch.js --dry-run

# 2. A 우선순위 3개만 시험 실행
node tools/effect-images/chatgpt-batch.js --priority A --limit 3

# 3. 특정 ID만 지정 + 저장 시 manifest 상태를 '원본 수령'으로 갱신
node tools/effect-images/chatgpt-batch.js --only 23-elite-bladedancer,24-elite-smith --update-manifest

# 4. 전체 미제작 항목 실행 (이미 sources/<ID>.png가 있으면 자동 건너뜀)
node tools/effect-images/chatgpt-batch.js
```

- 첫 실행 시 Chrome 창이 열리며, 로그인이나 보안 확인이 필요하면 터미널이 일시정지합니다. 브라우저에서 직접 완료한 뒤 터미널에서 `Enter`를 누르면 이어서 진행합니다(로그인 세션은 `tools/effect-images/.chatgpt-profile/`에 유지되며 gitignore됩니다).
- Google 로그인 등이 새 Chrome 프로필에서 제한될 때는 평소 Chrome을 디버깅 포트로 실행한 뒤 `--cdp http://127.0.0.1:9222`로 연결할 수 있습니다.
- 특정 ChatGPT 프로젝트 폴더 안에서 생성하려면 `--url <프로젝트 URL>`을 넘깁니다.
- 전체 옵션은 `node tools/effect-images/chatgpt-batch.js --help`로 확인합니다.

## Gemini 웹 배치 자동화 (`gemini-batch.js`)

`chatgpt-batch.js`와 같은 대상·옵션으로 Gemini 웹에 첨부·전송하고 생성 이미지를 `sources/<ID>.png`로 저장합니다. 공통 로직은 `batch-common.js`에 있습니다.

```sh
scripts/gemini-batch.sh --only <ID1,ID2,...>
```

이 스크립트는 디버깅 Chrome 실행, Gemini 탭 열기, 일괄 생성을 한 번에 합니다. 뒤에 붙인 옵션은 `gemini-batch.js`로 전달됩니다. 아래 두 명령을 차례로 실행하는 것과 같습니다.

```sh
npm run chrome:gemini --prefix tools/effect-images   # 백그라운드 옵션을 켠 디버깅 Chrome
node tools/effect-images/gemini-batch.js --cdp http://127.0.0.1:9222 --no-new-chat --update-manifest --timeout 300 --max-restarts 3
```

두 계정에서 창 3개씩, 모두 6개를 동시에 돌리려면 다음과 같이 실행합니다.

```sh
scripts/gemini-batch.sh --account 1,2 --workers 3
```

- `--account`에는 계정 번호(1~9)를 쉼표로 이어 적습니다(기본값 `1`, 예: `1,2,3`). 번호마다 Chrome이 따로 열리며 포트는 9222부터 차례로, 프로필은 1번이 `.chatgpt-profile`, 나머지가 `.gemini-profile-<번호>`입니다. 2번부터는 처음 열린 Chrome에서 한 번 로그인합니다.
- `--workers <N>`은 계정마다 동시에 돌릴 창 수입니다(기본값 1). 추가 창은 자동으로 열고 끝나면 닫습니다. `--limit`은 모든 창을 합친 개수입니다.
- 항목을 꺼낼 때마다 `manifest.json`을 다시 읽으므로 실행 중에 추가한 항목도 이어서 처리합니다. 남은 항목이 없고 모든 창의 작업이 끝나면 종료합니다.
- 항목별 잠금(`.batch-claims/`)이 있어 여러 터미널에서 실행해도 같은 항목을 동시에 만들지 않습니다.
- 질문은 한 번에 하나씩 창 이름과 항목 ID를 붙여 묻고, 그동안 다른 창은 계속 작업합니다. `q`는 모든 창을 멈추며, 다른 창은 진행 중인 항목까지 마칩니다.
- 연결한 탭의 계정(`/u/N/`)으로 새 채팅 주소를 정합니다. 다른 주소는 `--url`로 넘깁니다.
- 프롬프트 앞에 이미지 생성 지시, 투명 배경 PNG 지시, 우측 하단 워터마크 회피용 하단·우측 하단 여백 지시를 붙입니다(나노바나나 3 기준). 투명 출력이 안 되는 모델이면 `--magenta`로 마젠타 단색 배경을 요청합니다. 문장을 바꾸려면 `--prefix "<문장>"`, 빼려면 `--no-prefix`.
- 투명하게 받은 이미지는 알파를 유지하고 빈 곳의 옅은 픽셀(알파 16 미만)만 지웁니다. 불투명하게 오면 저장할 때 테두리에서 배경색(단색 또는 가짜 체크무늬)을 찾아 가장자리부터 이어진 부분을 투명 처리합니다(`background.js`). 받은 그대로의 원본은 `sources/raw/<ID>.png`에 남깁니다. 끄려면 `--keep-background`, 너무 많이/적게 지워지면 `--bg-tolerance <N>`(기본 48)을 조정합니다.
- 모든 조작을 DOM 이벤트로 하므로 Chrome 창이 다른 데스크톱(Space)에 있거나 다른 창 뒤에 있어도 동작합니다. Gemini 탭은 그 창에서 선택된 탭으로 둡니다. 기본으로 탭을 앞으로 가져오지 않으며, 필요하면 `--front`를 줍니다.
- 이미지가 없는 답이 끝나면(거절·한도 등) 답 내용을 보여 주고 재시도·건너뛰기를 묻습니다.
- 저장하는 이미지는 화면에 표시된 생성 이미지입니다(Gemini가 `blob:` 주소를 바로 해제하므로 canvas로 복사). 기본 접두사로 하단·우측 하단 여백을 확보해 워터마크가 그림에 겹치지 않게 하며, 여백에 남은 워터마크는 가공 단계에서 정리합니다.
