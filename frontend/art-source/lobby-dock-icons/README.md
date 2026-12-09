# 재화 교환소 아이콘

- 원본과 프롬프트는 `currency-exchange-source.png`와 `currency-exchange-prompt.txt`에 보관합니다. Codex 내장 ImageGen을 사용했습니다.
- Pixel Art Fixer `process(source_bytes, mode='full', force_step=41)`의 31×31 결과는 `currency-exchange-fixer.png`입니다. 자동 감지 결과가 141×141이어서, 24×24 버튼 안에 두 화살표와 여백을 넣을 수 있는 간격을 지정했습니다.
- Fixer 결과의 아래쪽 화살표 손잡이를 (7, 19)에서 (8, 19)까지 한 픽셀 연장했습니다. 두 화살표는 각각 (5, 6)과 (5, 16)에서 시작하는 21×10 영역을 잘라 24×24 투명 캔버스의 (1, 1)과 (1, 12)에 배치했습니다. 화살표 사이에는 투명한 한 행을 두었습니다.
- 24×24 캔버스에서 위 화살표는 1–7행(윗반쪽), 아래 화살표는 16–21행(아랫반쪽)을 남겼습니다. 위 화살표를 3픽셀 내리고 아래 화살표를 3픽셀 올려 간격을 줄였습니다. 행 번호는 0부터 셉니다.
- 완성본은 `frontend/src/assets/pixel/meta/icon-exchange.png`입니다. 색상을 16개 이하로 제한하고 이진 알파를 사용한 팔레트 PNG로 저장했습니다.
