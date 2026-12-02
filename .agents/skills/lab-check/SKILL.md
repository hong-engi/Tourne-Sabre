---
name: lab-check
description: Apply every Tourne-Sabre Lab memo (enemy notes, skill/spell/augment feedback, new ideas, augment idea drafts) and clean up verified completed notes when the user requests /lab-check, $lab-check, or a Lab memo check.
---

# Lab check

Work in the Tourne-Sabre checkout containing `ENEMY_NOTES.json`. Read its `AGENTS.md` and `docs/MEMO.md`.

A Lab memo check covers **all four Lab memo sources**, not only enemy notes. Start by running `node tools/memo/pending.js`, which lists every pending item, and report a result for each source (write “0건” for an empty one):

| Source | Workflow |
| --- | --- |
| `ENEMY_NOTES.json` | this file + `.agents/skills/enemy-lab-workflow/SKILL.md` |
| `tools/feedback/feedback.json` | `.agents/skills/feedback-workflow/SKILL.md` |
| `LAB_IDEAS.json` | `docs/MEMO.md` “새 아이디어 메모” |
| `AUGMENT_IDEAS.json` (reviewed or `apply` drafts) | `docs/MEMO.md` “증강 초안” |

The rules below are for enemy notes; the other sources follow their linked workflow and the same delete-when-done rule (`docs/MEMO.md` “수정 후 삭제”).

Treat `/lab-check`, `$lab-check`, or a natural-language Lab memo check/fix request as a request to complete the following work:

- Read every entry, including `note` and `done`. Check completed claims against code and relevant tests; a `done` label alone is not evidence.
- Apply every unfulfilled change request in `todo` or `note`, and finish any incomplete `done` request. Preserve unrelated working changes. For art changes follow the repository pixel art workflow.
- Update behavior regression tests and `docs/ENEMIES.md`, build as the AGENTS.md Verification Policy requires, and run tests or inspect affected enemies in Lab only when the user asked for it. Report any verification that could not be completed honestly.
- Delete every fully implemented and verified `done` enemy memo, including entries completed during this run. Do not leave newly completed entries in `done` for a later cleanup. The user's Lab memo check/fix request authorizes this cleanup without a separate confirmation. Preserve unresolved or unverified entries.
- Preserve informational notes that request no change, unresolved requests, and entries edited by the user during the run. Re-read the file before writing and modify an entry only if its text, status and timestamp still match the version inspected.
- Report the applied enemies, removed completed entries, verification results and any remaining requests. Never clear a memo file wholesale.
