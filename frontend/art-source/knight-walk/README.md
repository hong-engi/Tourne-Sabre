# 플레이어 기사 이동

기존 `frontend/src/assets/pixel/knight.png`를 원본으로 재사용했습니다. `prepare.py`에 다리와 건틀릿 외곽선, 명암, 망토 연결부의 직접 수정 좌표가 들어 있습니다. 원본이 이미 32×42픽셀 격자여서 그 위에서 작업했습니다. 체중을 싣는 두 프레임에서만 몸통이 1픽셀 내려가며, 디딘 발의 마지막 픽셀은 모든 프레임에서 y=41입니다.

부츠는 각각 무릎 바깥쪽 아래에 놓고, 앞뒤 움직임은 부츠의 길이와 높이로 표현합니다. 디딘 발, 뒤꿈치를 든 발, 들어 올린 발, 앞으로 나오는 발을 같은 좌우 간격으로 배치했습니다.

```sh
python3 frontend/art-source/knight-walk/prepare.py
```

Pillow가 필요합니다. `frames/`의 개별 PNG 6장, 192×42 투명 게임 시트 `frontend/src/assets/pixel/knight-walk.png`, 이미지 제작 Web UI의 시트와 GIF를 같은 프레임에서 저장합니다. Web UI 항목은 `21-knight-walk`입니다.

`mapdraw.js`의 플레이어 몸체 렌더러에서 이동 중에 90ms 간격으로 반복 재생합니다. 정지, 돌진, 동작 줄이기에는 기본 자세를 표시합니다.
