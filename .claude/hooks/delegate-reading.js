#!/usr/bin/env node
// UserPromptSubmit: plain stdout becomes context for the main session on every prompt.
if (process.env.DELEGATE_READING_DISABLED === '1') process.exit(0);
process.stdout.write(
  '[코드 읽기 위임] 이 요청에 코드 탐색이 필요하면 작업 크기와 관계없이 메인 세션에서 직접 찾지 말고 ' +
  'Agent(subagent_type: "explorer", Haiku)에게 file:line + 한 줄 요약을 요청하라. 심볼 하나는 `node tools/codeindex/find.js <심볼>`로 바로 조회. explorer를 띄웠으면 보고가 올 때까지 코드를 읽거나 검색하지 말고 기다린 뒤, 고칠 줄만 offset/limit으로 읽는다. ' +
  '위치를 이미 아는 줄을 읽는 것은 예외.\n'
);
