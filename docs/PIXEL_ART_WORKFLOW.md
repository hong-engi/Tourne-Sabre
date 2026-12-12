# 픽셀 어셋 제작 가이드

먼저 [이미지 가공과 Web UI 사용 지침](IMAGE_PROCESSING_WORKFLOW.md)을 읽고 기존 [제작 Web UI](http://127.0.0.1:3003/)에서 대상 항목·레퍼런스·프롬프트를 확인한다. 이후에도 같은 목록과 상태 기록을 갱신하며 사용한다.

Tourne-Sabre의 기본 제작 순서는 **사용자가 ChatGPT 웹에서 생성한 원본 전달 → Pixel Art Fixer로 격자 복원 → 최대 16색으로 정리 → 픽셀 단위 마무리 → 실제 크기 확인 → 게임 적용**이다. 사용자가 Codex에서 생성을 명시적으로 요청한 경우에만 ImageGen으로 원본을 만든다.

여기서 **마무리란 칼끝 몇 픽셀을 지우거나 더하고, 외곽선과 교차점을 직접 다듬는 작업**이다. Codex가 수정까지 수행한다. 생성 결과를 보여 주고 사용자가 문제를 찾아주기를 기다리는 단계로 취급하지 않는다.

## 1. 기준 형태와 표시 크기 정하기

- 기존 게임 어셋에서 기준을 고른다. 실루엣, 비례, 픽셀 밀도, 외곽선, 명암과 조명 방향을 맞춘다.
- 큰 범위로 표시되는 이펙트는 작은 셀로 일괄 축소하지 않고 실제 인게임 범위에 맞춰 셀 해상도를 크게 잡는다([범위·표시 크기에 따른 해상도 기준](IMAGE_PROCESSING_WORKFLOW.md#이펙트-범위표시-크기에-따른-해상도화질-기준)).
- 아이콘은 실제 표시 크기인 **32px·40px**를 기준으로 설계한다. 확대했을 때의 장식보다 작은 크기에서의 구별을 우선한다.
- 승인된 형태를 유지한다. 쌍검의 칼끝이 뭉툭하면 끝부분을 정리한다. 넓고 묵직한 대검을 가늘고 긴 레이피어로 바꾸지 않는다.
- 관련 어셋은 같은 금속·금색·외곽선 색을 재사용한다. 기존 어셋은 각각 최대 16색이며, 세트 전체의 공통 팔레트가 이미 구현된 것은 아니다.

## 2. 원본 준비

기존 Web UI에 항목별 레퍼런스와 독립적인 TXT 프롬프트를 준비하고, 사용자가 웹에서 만든 PNG 원본을 가져오면 해당 항목에 연결한다. 원본과 실제 사용한 프롬프트를 `frontend/art-source/<세트명>/`에 보존한다. 용도, 기준 이미지, 실루엣, 팔레트 방향, 조명과 투명 배경을 지정한다. 몬스터 전용 효과의 레퍼런스에는 실제 해당 몬스터를 포함한다.

사용자가 내장 도구로 생성을 요청했다면 신규 어셋이나 형태 전체를 다시 설계할 때 ImageGen을 사용한다. 이미 적합한 형태가 있고 문제가 몇 픽셀에 한정되면 **기존 결과를 직접 수정**한다. 국소 수정 때문에 전체 이미지를 반복 생성하지 않는다.

## 3. Fixer로 격자 복원하고 16색으로 정리

[Pixel Art Fixer](https://github.com/Retro-Diffusion/pixel-art-fixer)의 오픈소스 Python API를 사용한다. 검증한 커밋은 `ef376e57e1c272633ca2dbf5f29ec3fcf6596465`이다.

### 현재 로컬 설치 위치

- Fixer 프로젝트: `/private/tmp/tourne-pixel-fixer-eval/`
- Python 구현 및 스크립트 인자: `/private/tmp/tourne-pixel-fixer-eval/python/`
- macOS의 `/tmp/tourne-pixel-fixer-eval/`도 같은 위치를 가리킨다.

Fixer는 ArcBlade 저장소 밖의 임시 경로에 설치되어 있다. 사용 전에 `python3 tools/pixel/pixel.py doctor`로 확인하고, 없거나 커밋이 다르면 `python3 tools/pixel/pixel.py setup`으로 검증 커밋을 다시 받는다(의존성까지 설치하려면 `--install-deps`). 다른 위치를 쓰려면 `PIXEL_FIXER` 환경 변수를 지정한다. 효과 이미지 계획 항목의 반복 명령은 [자동화 명령](IMAGE_PROCESSING_WORKFLOW.md#자동화-명령)을 따른다.

```sh
# ArcBlade 저장소 루트에서 실행
python3 frontend/art-source/skill-icons/prepare.py /private/tmp/tourne-pixel-fixer-eval/python --only twinBlade
```

1. 아틀라스는 원본 해상도에서 셀 단위로 자른다.
2. `process(source_bytes, mode='full')`로 복원한다. 자동 검출이 부적절하면 근거 있는 `force_step`을 지정하고 기록한다.
3. 투명 픽셀을 제외한 팔레트로 보이는 RGB 색을 최대 16개로 줄인다. 디더링은 끄고 알파는 `0` 또는 `255`로 유지한다.
4. 원본과 Fixer 결과를 보관한다. 형태를 가로세로로 늘이거나 복원 결과를 무조건 작은 크기로 줄이지 않는다.

기존 바닥은 `force_step=1254/64`, 스킬 아이콘은 원본 긴 변을 48칸으로 복원하는 설정을 사용한다. 이 수치는 해당 어셋의 설정이며 다른 어셋에 그대로 적용하지 않는다. **격자 복원과 색상 제한만으로 그림이 완성되지는 않는다.**

## 4. 픽셀 단위로 직접 마무리하기

Aseprite 같은 픽셀 편집기나 좌표를 지정하는 이미지 처리 스크립트로 수정한다. 재현 가능한 작은 수정에는 스크립트를 사용해도 된다. 효과 이미지 계획 항목은 `pixel.py to-aseprite <ID>`로 편집용 `.aseprite`를 만들고, 손본 뒤 `pixel.py from-aseprite <ID>`로 검사·반영한다. Aseprite는 `/opt/homebrew/bin/aseprite` 같은 심볼릭 링크로 실행하면 `gui.xml`을 찾지 못하므로 앱 내부 실행 파일을 쓴다(스크립트가 자동으로 고른다). 먼저 수정 전 파일을 보존하고, 해당 이미지의 정수 픽셀 격자에서 작업한다.

자동 변환 중 종료 팝업이 뜨면 [macOS Aseprite 종료 대응](IMAGE_PROCESSING_WORKFLOW.md#macos에서-aseprite가-예기치-않게-종료될-때)을 따른다.

| 문제 | 직접 할 수정 |
| --- | --- |
| 뭉툭한 칼끝 | 끝의 불필요한 픽셀을 지우고 짧은 계단으로 한 점에 모이도록 정리 |
| 울퉁불퉁한 대각선 | 계단 간격을 정돈하고 튀어나온 픽셀 제거 |
| 두꺼워진 외곽선 | 겹친 선을 줄이고 끝·모서리에서 형태가 무너지지 않게 조정 |
| 뭉친 교차점 | 앞쪽 칼날의 연속성을 살리고 뒤쪽 칼날의 경계만 필요한 만큼 구분 |
| 좁아서 붙어 보이는 틈 | 투명 픽셀을 확보해 두 물체가 작은 크기에서도 구별되게 정리 |
| 색 잡음·고립 픽셀 | 기존 팔레트 색으로 통합하거나 불필요한 점 제거 |

수정은 원래의 폭·길이·각도·장식과 시각적 무게를 보존한다. 사용한 크기, 수정 좌표와 색상, 수정 이유를 어셋 기록에 남긴다. 편집 가능한 원본 또는 수정 스크립트와 완성 PNG를 함께 보관한다.

## 5. 최종 표시 결과 확인하기

- 효과 이미지 계획 항목은 `pixel.py check <ID>`로 규격을 검사하고 `pixel.py preview <ID>`가 만든 한 장으로 확인한다.
- 32px·40px 실제 크기와 정수 배율 확대본을 함께 확인한다. 칼끝, 교차점, 빈 공간과 픽셀 계단을 비교한다.
- 캐릭터·검·바닥·스킬바를 함께 놓고 비례, 색, 명암과 스타일이 맞는지 확인한다.
- 색상 수 ≤16, 이진 알파, 투명 가장자리와 여백을 확인한다. 바닥은 반복 경계도 확인한다.
- 현재 `skillIconOutline.js`는 표시 크기별로 남색 `#0b1220` 외곽선 1픽셀과 투명 여백 2픽셀을 재구성한다. **이 자동 처리 이후에도 손본 칼끝과 틈이 살아 있는지 확인한다.**
- 후처리가 국소 수정을 덮어쓰면 처리 순서나 해당 어셋의 출력 방식을 고친다. 완성한 표시 크기별 PNG를 사용할 경우에는 외곽선을 다시 생성하지 않도록 연결한다.

현재 변환 스크립트와 자동 외곽선 처리는 픽셀 마무리를 대신하지 않는다. 수작업 결과를 변환 스크립트로 덮어쓰지 않도록 별도 보존한다.

## 6. 게임 적용과 재현

최종 스프라이트는 무손실 팔레트 PNG로 내보낸다. 팔레트 PNG는 색상표와 픽셀별 색상 인덱스를 저장한다. 다시 읽었을 때 가로·세로 크기와 모든 픽셀의 RGBA 값이 원본과 일치하고 파일 크기가 줄어들면 변환본을 사용한다. 두 조건을 만족하는 변환본을 얻기 어려우면 기존 PNG를 사용한다.

최종 PNG는 `frontend/src/assets/pixel/`에 둔다. 파일명은 `xp-crown.png`처럼 소문자와 하이픈을 사용한다. 스킬 아이콘은 키가 아닌 스킬 ID에 연결한다.

**픽셀 스타일은 어셋에 적용한다.** 화면 전체를 픽셀화하지 않는다. 글자는 디스플레이 해상도로 표시하고, 이동·회전·찌르기·이펙트는 시간 기반으로 부드럽게 움직인다. 어셋 교체만으로 충돌 반경을 바꾸지 않는다.

다음 명령은 저장소 루트에서 실행한다. Python 환경에는 Fixer의 의존성인 Pillow, NumPy, SciPy, OpenCV가 필요하다.

```sh
# 경험치 보석: 생성 원본 → Fixer → 16색
python3 frontend/art-source/xp-pickups/prepare.py /path/to/pixel-art-fixer/python

# 스킬 아이콘 한 개만 변환
python3 frontend/art-source/skill-icons/prepare.py /path/to/pixel-art-fixer/python --only twinBlade

# 기본 어셋: 보존된 비교 실험 결과를 설치
python3 frontend/art-source/pixel/prepare_fixer_assets.py
```

위 명령은 변환·설치용이며 직접 픽셀을 다듬는 단계는 포함하지 않는다. 기본 어셋 설치에는 `output/pixel-tool-comparison/`의 저장된 결과가 필요하다. 미리보기 스크립트 일부는 macOS Menlo 폰트를 사용한다.

세부 기록: [기본 어셋](frontend/art-source/pixel/README.md), [경험치 보석](frontend/art-source/xp-pickups/README.md), [스킬 아이콘](frontend/art-source/skill-icons/README.md), [변환 도구 비교](output/pixel-tool-comparison/README.md).
