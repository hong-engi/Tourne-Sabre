#!/usr/bin/env node
// UserPromptSubmit: plain stdout becomes context for the main session on every prompt.
if (process.env.DELEGATE_READING_DISABLED === '1') process.exit(0);
process.stdout.write(
  '[코드 읽기 위임] 이 요청에 코드 탐색이 필요하면(2개 이상 파일·위치 불명), 메인 세션에서 직접 읽지 말고 먼저 ' +
  'Agent(subagent_type: "explorer", Haiku)에게 file:line + 한 줄 요약을 요청하라. 심볼 하나는 `node tools/codeindex/find.js <심볼>`로 바로 조회. 메인 세션은 그 결과로 필요한 줄만 offset/limit으로 읽는다. ' +
  '파일 1개·위치가 이미 알려진 작은 수정은 예외.\n'
);
