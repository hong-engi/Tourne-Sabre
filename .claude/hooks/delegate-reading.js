#!/usr/bin/env node
// UserPromptSubmit: plain stdout becomes context for the main session on every prompt.
if (process.env.DELEGATE_READING_DISABLED === '1') process.exit(0);
process.stdout.write(
  '[코드 탐색] 먼저 `node tools/codeindex/find.js <심볼>`로 찾는다. 읽기 전에 이 요청을 끝낼 때까지 볼 코드 파일을 모두 센다(호출마다 새로 세지 않는다). ' +
  '합쳐서 3개 이하면 직접 검색하고 필요한 줄만 읽는다. 4개 이상이거나, 위치를 모르거나, 동작을 프런트와 백엔드에 걸쳐 따라가야 하면 처음부터 Agent(subagent_type: "explorer")에게 맡기고, 보고가 올 때까지 코드를 읽지 않는다. ' +
  '직접 읽다가 네 번째 파일이 필요해지면 거기서 멈추고 남은 질문을 한 번에 맡긴다.\n'
);
