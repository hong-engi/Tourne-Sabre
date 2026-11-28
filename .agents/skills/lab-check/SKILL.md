---
name: lab-check
description: Apply all Tourne-Sabre Enemy Lab feedback and clean up verified completed notes when the user requests /lab-check, $lab-check, or a Lab memo check.
---

# Lab check

Work in the Tourne-Sabre checkout containing `ENEMY_NOTES.json`. Read its `AGENTS.md` and `.agents/skills/enemy-lab-workflow/SKILL.md` for the implementation workflow.

Treat `/lab-check`, `$lab-check`, or a natural-language Lab memo check/fix request as a request to complete the following work:

- Read every entry, including `note` and `done`. Check completed claims against code and relevant tests; a `done` label alone is not evidence.
- Apply every unfulfilled change request in `todo` or `note`, and finish any incomplete `done` request. Preserve unrelated working changes. For art changes follow the repository pixel art workflow.
- Update behavior regression tests and `ENEMIES.md`, run the repository verification workflow, rebuild the :3001 play build, and inspect affected enemies in Lab. Report any verification that could not be completed honestly.
- Delete every fully implemented and verified `done` enemy memo, including entries completed during this run. Do not leave newly completed entries in `done` for a later cleanup. The user's Lab memo check/fix request authorizes this cleanup without a separate confirmation. Preserve unresolved or unverified entries.
- Preserve informational notes that request no change, unresolved requests, and entries edited by the user during the run. Re-read the file before writing and modify an entry only if its text, status and timestamp still match the version inspected.
- Report the applied enemies, removed completed entries, verification results and any remaining requests. Do not clear the file wholesale or touch `tools/feedback/feedback.json`; that belongs to the separate skill/augment feedback workflow.
