# 플레이어 기사 쓰러짐

`knight.png`와 `knight-directions.png`의 몸체에서 투구와 갑주를 가져오고, 무릎을 굽힌 다리와 바닥에 닿은 망토를 기존 팔레트로 직접 그렸습니다. 32×42픽셀 셀 3개를 정면, 뒷모습, 오른쪽 방향별로 저장합니다. 게임은 오른쪽 시트를 반전해 왼쪽 모습을 그립니다.

```sh
python3 frontend/art-source/knight-fall/prepare.py
```

Pillow가 필요합니다. 출력은 게임의 `frontend/src/assets/pixel/knight-fall.png`와 이미지 제작 Web UI의 `24-knight-fall` 항목입니다. GIF는 왼쪽부터 위, 왼쪽, 아래, 오른쪽을 보여 줍니다.

사망 후 100ms까지 무릎이 꺾이는 모습, 210ms까지 몸이 기우는 모습을 표시합니다. 쓰러진 자세는 화면이 페이드될 때까지 유지합니다. 동작 줄이기에서는 쓰러진 자세를 처음부터 표시합니다.
