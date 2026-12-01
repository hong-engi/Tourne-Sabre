# Effect image planner UI

A small, dependency-free local viewer for `EFFECT_IMAGE_PLAN.md` and the effect image plan data under `frontend/art-source/effect-image-plan/`.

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
- Animation entries with `animation_source` show the style reference and the original sprite in separate panels. Each panel has its own PNG copy and download controls.

Clipboard image writing requires a browser that supports `ClipboardItem` for `image/png` and permits clipboard access. If it is unavailable or denied, the UI downloads the reference PNG and reports that clipboard copy did not succeed. Prompt copy selects the read-only text as a manual fallback.

## Check

```sh
node --test tools/effect-images/server.test.js
node --check tools/effect-images/server.js
node --check tools/effect-images/app.js
```

Entries with a valid `processing` manifest record also show a processed-result panel. It previews the GIF and reports the actual frame and sheet geometry, and the download button serves the processed PNG. Both processed routes require the manifest's exact ID-based output and preview paths; originals remain available.

## ChatGPT 웹 배치 자동화 (`chatgpt-batch.js`)

`manifest.json`의 `미제작` 항목(`references/<ID>.png` + `prompts/<ID>.txt`)을 ChatGPT 웹에 순서대로 첨부·전송하고, 생성된 이미지를 `frontend/art-source/effect-image-plan/sources/<ID>.png`로 저장합니다.

`animation_source`가 있는 항목은 스타일 참고판과 일러스트 원본 두 장을 순서대로 첨부합니다. `--dry-run` 출력에서 해당 항목의 원본 파일을 확인할 수 있습니다.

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
