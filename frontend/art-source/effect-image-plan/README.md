# 외부 생성용 이펙트 이미지 계획

전체 목록·우선순위·기존 소재 재사용·현재 능력 전체 대조는 [EFFECT_IMAGE_PLAN.md](../../../EFFECT_IMAGE_PLAN.md)를 확인하세요.

각 항목은 `prompts/<ID>.txt`의 전체 내용을 복사하고 같은 이름의 `references/<ID>.png`를 ChatGPT 웹에 첨부하면 됩니다. 프롬프트는 각각 독립적으로 사용할 수 있습니다. 13종은 애니메이션 시트, 6종은 단일 이미지, 1종은 정적 변형 모음입니다. 모든 상태는 미제작/미연결입니다.

`manifest.json`은 셀 크기·시트 배열·생성 원본 요청 크기·재생 방식·프레임별 설명·근거 코드 위치를 담습니다. 이미지가 도착하면 실제 원본 해상도와 가공 내역을 기록하고 원본/변환본/수작업 결과를 분리해 보존합니다.

저장소 루트에서 `node tools/effect-images/server.js`를 실행하고 [로컬 Web UI](http://localhost:3003)를 열면 항목 이동·검색과 PNG/텍스트 복사·다운로드를 할 수 있습니다. 이미지 복사 버튼은 레퍼런스 이미지의 좌상단에 있습니다.

레퍼런스마다 실제 시전자·대상과 효과 스타일을 분리했습니다. 수문장 효과에는 두 수문장, 간수 사슬에는 간수·말뚝, 버섯 연무에는 균열 버섯이 포함됩니다. 사용자·대상은 `reference_subjects`의 `caster`/`target`, 형태·재질 예시는 `style`로 기록합니다. 실제 사용 맥락은 `reference_context`와 각 TXT의 ‘레퍼런스 해석’을 확인하세요.

`python3 frontend/art-source/effect-image-plan/prepare_references.py`로 모든 레퍼런스를 재구성할 수 있습니다. `--only <ID>`는 한 항목만 처리합니다. Pillow와 Apple SD Gothic Neo 또는 Noto Sans CJK 한글 폰트가 필요합니다. 기존 게임 PNG를 배치할 뿐 새 그림을 생성하거나 원본 자산을 수정하지 않습니다.
