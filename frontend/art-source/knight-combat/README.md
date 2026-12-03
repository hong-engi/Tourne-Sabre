# 기사 돌진 및 피격

`knight.png`, `knight-walk.png`, `knight-directions.png`의 투구와 갑주를 재사용했습니다. 돌진의 망토 주름과 건틀릿, 피격의 상체 자세를 기존 픽셀 격자와 팔레트에서 직접 편집했습니다. 셀 크기는 32×42이며 정면, 뒤, 오른쪽 순으로 배열합니다. 왼쪽은 오른쪽을 반전합니다.

```sh
python3 frontend/art-source/knight-combat/prepare.py
```

Pillow가 필요합니다. 게임용 `knight-dash.png`와 `knight-hurt.png`, 두 Web UI 항목 `25-knight-dash`, `26-knight-hurt`의 시트와 미리보기를 저장합니다. GIF는 왼쪽부터 위, 왼쪽, 아래, 오른쪽 방향입니다.

- 돌진은 도약·질주·착지 3프레임입니다. 돌진 베기는 50ms, 140ms, 70ms로 표시하고, 돌격은 같은 비율을 실제 이동 시간에 맞춥니다.
- 피격은 움찔·회복 2프레임입니다. 기존 피격 표시 신호에서 70ms와 80ms를 재생합니다.
