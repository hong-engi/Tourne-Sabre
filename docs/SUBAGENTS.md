# Subagent Orchestration

## Shared rules (Claude Code and Codex)

The user wants subagents used by default in this project (this counts as their explicit request for both Claude Code and Codex). The main session orchestrates: it owns judgment, design, effect/pixel-art decisions, and edits to shared hot files. Apply the tool-specific section for the current client.

- Never let two agents edit the same file at once. Changes to `mapdraw.js`, `gameRules.js`, `skills.js`, effects, and pixel art stay in the main session unless they are the only work in flight.
- `.claude/hooks/token-guard.js` (PreToolUse on Read/Bash/Grep, registered in `.claude/settings.json`) also caps the main session at 600 lines of code read (Read and `sed -n a,bp`) per user prompt; subagents (hook input has `agent_id`) and docs are exempt, and `TOKEN_BUDGET_LINES` changes it (0 = off). Grep-tool content searches need `head_limit` <= 40. Look a symbol up with `node tools/codeindex/find.js <symbol> [--ctx N --uses N]` (definition with a few lines, then uses, 200-char lines). It also blocks reading a file over 400 lines or 24KB without `limit`, re-reading the same unchanged file range within 20 minutes (read a different range if it really left context), and grep output with no `| cut -c… | head` (or `-c`/`-l`/`-o`/`-m`). Find the lines with `grep -n … | cut -c1-200 | head` first, then read just that range. `TOKEN_GUARD_DISABLED=1` turns the guard off.
- **Code exploration always goes to `explorer`, whatever the task size.** The main session does not search for code or read files to find out where something is. It gives the explorer every question in one brief, then **waits for the report before reading or searching any code**: meanwhile it does work that needs no code (docs, notes, planning) or ends the turn. After the report it reads only the lines it will edit. Follow-up questions go to the same explorer. Looking up one known symbol with `node tools/codeindex/find.js` and reading lines whose location is already known are not exploration.
- `.claude/hooks/explorer-gate.js` (PreToolUse, SubagentStart, SubagentStop) enforces that rule in Claude Code. In the main session it blocks grep/rg/find/Grep/Glob over code and printing code with cat/head/awk, and while an explorer is running it blocks every code read, `find.js` included. Subagents, docs, logs, `grep -c` and piped output are exempt. A lost stop event clears after 15 minutes. It cannot see files opened inside a script (`python`, `node -e`); do not use that to get around it. `EXPLORER_GATE_DISABLED=1` turns it off.
- `.claude/hooks/delegate-reading.js` (UserPromptSubmit) reminds the Claude Code main session on every prompt to send code exploration to `explorer` (Haiku) first. `DELEGATE_READING_DISABLED=1` turns it off.
- Edits of up to 20 changed lines of code per user request stay in the main session; delegating them costs more than it saves. Finding the code for them still goes to `explorer`. **Larger code changes go to `implementer`**, except in the files the main session owns (above). Several changes to the same files go to one implementer. If another session is editing those files, tell the user before starting.
- `.claude/hooks/implementer-gate.js` (PreToolUse on Edit/Write/Bash, UserPromptSubmit) enforces that limit in Claude Code for code under `frontend/`, `backend/`, `tools/` and `scripts/`. `mapdraw.js`, `gameRules.js`, `skills.js` and frontend files named `*effect*`, `*Fx*` or `*Art*` are free. It also blocks `sed -i`, `perl -i`, redirects and inline scripts that write code, because their size cannot be counted; a script saved to a file first is not seen, so do not use one to get around it. The count restarts with each user message, not with agent reports. `IMPLEMENTER_GATE_LINES` changes the limit (0 = off).
- Check a subagent's report against the actual diff/test output before telling the user it is done.

## Claude Code

Use the agent definitions committed in `.claude/agents/` (`explorer.md`, `implementer.md`, `test-runner.md`) with their model assignments. They are in the repository so cloud sessions get them too; project definitions take precedence over same-named ones in `~/.claude/agents/`, so edit the repository files to change them:

- `explorer` (Haiku): locating code across many files, e.g. mapping each playtest/Lab memo to its `file:line`. Use it instead of reading widely in the main session.
- `implementer` (Sonnet): a well-scoped change whose files no other in-flight work touches (e.g. a backend-only feature, `PauseMemo.js` + `playLog.js`). Brief it with goal, files, constraints, and done criteria.
- `test-runner` (Sonnet): running backend/frontend suites after changes and summarizing failures.

## Codex

Use Codex's native subagent tools for the roles below. The Claude Code definitions and Haiku/Sonnet model assignments apply only to Claude Code; they are not Codex agent configuration. Minimize total usage through completion, including delegation, review, and repair; speed is not a priority. Always pass an explicit model and reasoning effort to `spawn_agent`, including for custom task names. Use `gpt-6-luna` or `gpt-6.1-terra` for every subagent.

- `explorer` (`gpt-6-luna`, reasoning effort `low`): locate relevant code and return `file:line` references and a concise explanation. Explicitly select this model and effort when spawning. Keep exploration read-only.
- `implementer` (`gpt-6-luna`, reasoning effort `high`): implement a bounded change in explicitly assigned files, including relevant tests and local repairs. Explicitly select this model and effort when spawning. Provide the goal, allowed files, constraints, and done criteria; keep file ownership separate from other active work. Pass only the context needed for the assignment and return changed files, verification results, and unresolved decisions instead of full logs.
- `test-runner` (`gpt-6-luna`, reasoning effort `low`; `gpt-6.1-terra`, reasoning effort `medium`, for visual checks): run the requested backend/frontend checks after the required edits are ready, and return the commands, results, and actionable failure details. Report failures to the main session before making any fixes.
- Use native tools to spawn agents, send follow-up instructions, and collect results within the session's available concurrency limit. These role names describe delegated tasks; they do not require creating separate user-owned chats.
- Keep full build and diagnostic logs on disk and return the exit status, log path, and relevant lines. For visual checks, capture the affected region and repeat a capture when the observed state changes.
- Look up known symbols with `node tools/codeindex/find.js <symbol>` before widening the search. Reuse the returned file and line references when briefing a subagent.

### Codex usage checks

- Run `node scripts/codex-usage.js` for the last seven days or pass `--since` and `--until` with an explicit offset, such as `2026-12-05T00:00:00+09:00`. The report reads local Codex records for this checkout and groups attributed responses by root turn across the main agent, subagents, and automatic reviews. The default shows the five turns with the most uncached input plus output. Use `--limit 0` for totals only. These are recorded tokens. Use the Codex chat's usage view for credits.
- Compare the same task and completion criteria in fresh chats with the same model and effort. Review cached input, uncached input, output, model responses, and compactions together. Older or missing usage records can leave gaps.
- For a local RTK hook, review its trust status with `/hooks` in Codex CLI. Check a supported read-only command in a fresh chat and confirm it was rewritten before counting any savings.
