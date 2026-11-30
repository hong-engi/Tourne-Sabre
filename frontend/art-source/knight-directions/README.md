# 플레이어 기사 방향별 스프라이트

`source.png`는 [기존 정면 레퍼런스](../effect-image-plan/references/22-knight-directions.png)와 [프롬프트](../effect-image-plan/prompts/22-knight-directions.txt)를 사용해 내장 ImageGen으로 한 번 생성한 1536×1024 RGBA 시트입니다. 위쪽은 뒷모습, 아래쪽은 오른쪽 옆모습이며 각 행은 기본 자세와 서로 다른 발을 내딛는 자세 두 장입니다.

```sh
python3 frontend/art-source/knight-directions/prepare.py /private/tmp/tourne-pixel-fixer-eval/python
```

원본을 512×512 셀로 분리하고 알파를 이진화한 뒤 Pixel Art Fixer의 공통 10.25px 격자로 복원합니다. 자동 감지는 셀별로 다른 격자를 선택했으며, 공통 격자에서는 비례를 유지한 채 기존 32×42 셀 높이에 맞습니다. `fixer/`의 변환본을 기존 정면 기사 팔레트에 맞추고, 투구와 어깨 위치를 고정하고 부츠 가장자리·앞뒤 발의 명암·들어 올린 발을 픽셀 단위로 정리했습니다.

`frames/`의 앞 7장(`up-00`–`up-06`)은 뒷모습, 뒤 7장(`right-00`–`right-06`)은 오른쪽 옆모습입니다. 첫 장은 정지 자세입니다. 보행은 뒤의 6장을 90ms씩 재생합니다. 좌측은 오른쪽 옆모습을 반전하며, 아래쪽은 기존 정면을 사용합니다. GIF는 왼쪽부터 위, 왼쪽, 아래, 오른쪽 순서로 동시에 보여 줍니다.

게임 시트는 `frontend/src/assets/pixel/knight-directions.png`이며, 이미지 제작 Web UI의 항목은 `22-knight-directions`입니다.
