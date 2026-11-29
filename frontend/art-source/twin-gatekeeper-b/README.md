# 쌍둥이 수문장 B

`gatekeeperB`가 16×16 코드 임시 그림을 사용하던 누락을 보완했다. 기존 A의 금속 갑옷, 금 테두리, 반달 방패와 철퇴 비례를 유지하고, 천·깃털·방패 면을 파랑으로 구분했다. 방패와 철퇴 배치는 A와 좌우 반대다. 충돌 반경과 전투 동작은 기존 값을 사용한다.

내장 ImageGen으로 기존 `enemy-elites/gatekeeper-source.png`를 참고해 생성했다. 정확한 프롬프트는 `prompt.txt`, 원본은 `source.png`다.

Pixel Art Fixer 커밋 `ef376e57e1c272633ca2dbf5f29ec3fcf6596465`, `mode=full`로 변환했다. `force_step`은 알파 영역으로 자른 원본 긴 변/64로, A와 같은 처리 밀도를 사용한다. 실제 수치는 `metadata.json`에 기록한다. Fixer 결과는 `fixer.png`, 56칸으로 정리한 12색 결과는 `quantized.png`, 남색 외곽선을 적용한 수정 전 이미지는 `before-cleanup.png`에 보존한다.

`cleanup.py`는 자동 외곽선이 철퇴 끝에서 두꺼워진 여섯 픽셀만 지워 끝을 좁힌다. 좌표와 전후 색상은 `cleanup-log.json`에 남긴다. 최종 `frontend/src/assets/pixel/gatekeeper-b.png`는 기존 A와 같은 53×60px, 16색 이하·이진 알파다. 수문장은 56px 크기로 그려지며, 별도의 아이콘 외곽선 처리는 적용되지 않는다.

재현:

```sh
python3 frontend/art-source/twin-gatekeeper-b/prepare.py /private/tmp/tourne-pixel-fixer-eval/python
python3 frontend/art-source/twin-gatekeeper-b/cleanup.py
```

검증: 최종 PNG는 13색, 알파 0/255, 사방 최소 1px 투명 여백을 확인했다. `inspection.png`는 A/B의 32·40·56px 및 5배 확대 비교다. `:3001/?lab&enemy=gatekeeper` 실시간 전투에서 붉은 A와 푸른 B가 함께 움직이고 방어·공격 상태에서도 두 PNG가 표시되는 것을 확인했다. 프런트엔드 103개와 백엔드 153개 테스트, 프로덕션 빌드가 통과했다.
