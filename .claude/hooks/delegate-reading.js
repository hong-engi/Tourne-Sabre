#!/usr/bin/env node
// UserPromptSubmit: plain stdout becomes context for the main session on every prompt.
if (process.env.DELEGATE_READING_DISABLED === '1') process.exit(0);
process.stdout.write(
  '[코드 탐색] 먼저 `node tools/codeindex/find.js <심볼>`로 찾는다. 볼 파일이 3개 이하면 직접 검색하고 필요한 줄만 읽는다. ' +
  '그보다 넓거나 위치를 모르면 Agent(subagent_type: "explorer")에게 맡기고, 보고가 올 때까지 코드를 읽지 않는다.\n'
);
