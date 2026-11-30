# Effect image planner UI

A small, dependency-free local viewer for `EFFECT_IMAGE_PLAN.md` and the effect image plan data under `frontend/art-source/effect-image-plan/`.

## Run

From the repository root:

```sh
node tools/effect-images/server.js
```

Open <http://127.0.0.1:3003>. Set `EFFECT_IMAGES_PORT` to use another port. The server listens on loopback only and only serves the planner UI, plan Markdown, and manifest-selected prompt/reference files.

## Use

- Search names, monster context, or source subjects; filter by priority and image type in the left rail. Open an item with its `#id` URL.
- Copy the displayed reference as PNG bytes, or download the exact PNG and prompt TXT.
- Use previous/next buttons in the sticky toolbar or the left/right arrow keys outside editable fields. Navigation follows the filtered list.
- The top-left image button copies the reference PNG. The sticky toolbar also copies the prompt without scrolling to its text panel.
- Click the reference image to view the full PNG in a separate tab.

Clipboard image writing requires a browser that supports `ClipboardItem` for `image/png` and permits clipboard access. If it is unavailable or denied, the UI downloads the reference PNG and reports that clipboard copy did not succeed. Prompt copy selects the read-only text as a manual fallback.

## Check

```sh
node --test tools/effect-images/server.test.js
node --check tools/effect-images/server.js
node --check tools/effect-images/app.js
```

Entries with a valid `processing` manifest record also show a processed-result panel. It previews the GIF and reports the actual frame and sheet geometry, and the download button serves the processed PNG. Both processed routes require the manifest's exact ID-based output and preview paths; originals remain available.
