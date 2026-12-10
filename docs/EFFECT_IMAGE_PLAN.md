# 이펙트 이미지 제작 목록

기준일: 2026-11-30 · 대상: 현재 Tourne-Sabre의 전투·스킬·주문·증강·적 공격·상태·보상 **이펙트 이미지**. 캐릭터 본체, 몬스터 본체, 아이콘, 바닥 타일 신규 제작은 이번 범위에 포함하지 않습니다.

현재는 도형으로도 게임이 동작합니다. 아래의 ‘제작 대상’은 고유한 형태를 더하기 위한 아트 계획이며, 이미지가 없어서 기능이 고장 났다는 뜻은 아닙니다. 렌더링 코드·실제 등록된 PNG·현재 선택 가능한 스킬/주문/증강 목록을 함께 조사했습니다. 작은 변형은 기존 소재를 가공하여 해결하고 같은 모티브를 여러 번 생성하지 않도록 묶었습니다.

## 제작 현황과 우선순위

- **A · 전용 소재 제작 권장: 12종**. 실제 사용 중인 효과 중 도형보다 고유 실루엣의 가치가 큰 소재입니다.
- **B · 선택 보강: 8종**. 현재 도형이나 기존 소재로 충분하거나 새 표시 연결이 필요한 항목입니다. 전부 만들 필요는 없습니다.
- 첫 제작 묶음은 **애니메이션 13종 + 정적 단일 6종 + 정적 변형 모음 1종**입니다. 2026-11-30 다운로드 원본 20개를 받아 **68셀 모두 가공하고 20종을 게임에 적용**했습니다. 후속 제작 항목은 아래 목록에서 확인할 수 있습니다.
- 각 항목마다 **독립적인 TXT 프롬프트와 전용 레퍼런스 PNG**가 있습니다. 애니메이션 TXT에는 프레임별 장면·셀 규격·배열·반복 여부·권장 재생시간을 적었습니다.
- 앞서 제안한 여섯 종류를 포함하는 확장 계획입니다. 잿불 꽃과 공용 폭발은 정적 한 장에서 **64×64px 프레임 6장**으로 변경했습니다.

## 웹에서 만드는 방법

### 로컬 제작 Web UI

저장소 루트에서 `node tools/effect-images/server.js`를 실행하고 [이펙트 제작 도구](http://localhost:3003)를 엽니다. 게임 서버나 MongoDB 없이 사용할 수 있습니다.

- 왼쪽 목록에서 검색·필터로 고르고 이전/다음 버튼이나 방향키로 항목을 이동합니다.
- **레퍼런스 이미지 좌상단의 이미지 복사**는 PNG 그림을 클립보드에 넣습니다. 웹 ChatGPT에 그대로 붙여 넣을 수 있습니다. 프롬프트 패널의 텍스트 복사도 함께 사용합니다.
- 브라우저가 이미지 클립보드를 허용하지 않으면 PNG 다운로드를 사용합니다. 텍스트 복사가 막히면 선택한 텍스트를 직접 복사합니다.
- 이미지와 TXT를 각각 다운로드할 수 있고 항목 주소의 `#ID`로 다시 돌아올 수 있습니다.
- 각 항목의 ‘가공 완료 결과’에서 GIF 미리보기와 완성 PNG를 확인합니다. 완성 PNG는 원래 생성 격자와 달리 게임 프레임 선택에 쓰기 쉬운 **1행 가로 시트**입니다. 상단 규격은 생성 요청, 결과 패널의 규격은 실제 가공 출력입니다.
- 서버 주소는 기본 `127.0.0.1:3003`이며 `EFFECT_IMAGES_PORT`로 포트를 바꿀 수 있습니다. 원본 manifest·TXT·PNG를 읽으며 별도 편집본을 만들지 않습니다.

### 직접 파일을 사용하는 방법

1. 아래 표에서 항목을 하나 고릅니다. 같은 행의 **레퍼런스 PNG를 ChatGPT 웹에 첨부**합니다.
2. **TXT 전체**를 복사해 붙여 넣습니다. 공통 프롬프트를 따로 합칠 필요가 없습니다.
3. 애니메이션은 GIF·영상 대신 **여러 프레임이 정해진 격자로 놓인 투명 PNG 스프라이트 시트 한 장**을 요청합니다. 정적 변형 모음은 시간 순서가 아닙니다.
4. 결과는 항목 ID로 이름을 붙여 **다운로드한 원본 PNG**로 가져옵니다. 스크린샷이나 임의 리사이즈를 피합니다.
5. 실제 생성 해상도나 격자가 요청과 다르더라도 원본을 보존합니다. 요청 크기는 제작 의도를 전달하는 규격이며 웹 생성기가 정확히 지킨다는 보장은 아닙니다. 프레임 수·동일 셀 크기·기준점·여백을 먼저 확인합니다.

최종 픽셀 크기는 **셀의 논리 격자**이며 게임상의 표시 크기·공격 반경이 아닙니다. 생성 원본은 가공 여유를 둔 확대 요청이고, 실제 적용에서는 셀을 원본 해상도에서 분리한 뒤 격자를 복원합니다. 그림을 찌그러뜨려 목표 칸에 맞추지 않습니다. 애니메이션의 이동·회전·흡입·페이드·범위 변화는 코드에서 연속적으로 처리합니다. 아래 시간은 제작 제안이며 네트워크가 제공하는 실제 지속시간에 맞춰 적용해야 합니다.

## 항목별 레퍼런스의 구성

20개 항목에 서로 다른 레퍼런스 PNG가 있습니다. 각 PNG는 **누가 쓰는지 / 누구에게 붙는지**와 **어떤 효과 형태·재질을 참고할지**를 따로 표시합니다. 몬스터 전용 효과에는 실제 해당 몬스터를 포함하고, 공용 효과에는 대표적인 사용자들을 함께 보여 줍니다. 플레이어 효과에는 플레이어를, 적에게 붙는 표식에는 대상의 예시도 넣었습니다.

| 이펙트 | 레퍼런스에 포함한 실제 사용자·대상 |
| --- | --- |
| 자폭병 기준 공용 폭발 · A05 | 자폭병, 풍선 등짐꾼, 이동성채 소라게 |
| 수문장 내려찍기·지면 균열 · A07/A08 | 쌍둥이 수문장 A·B |
| 국소 불꽃 · A09 | 플레이어, 화로 도롱뇽, 용광로 대포 |
| 간수 사슬 · A10 | 사슬 간수, 설치 말뚝 |
| 버섯 순간이동 · B17 | 균열 버섯 |
| 독 기포 · B18 | 균열 버섯, 중독되는 플레이어 |
| 출혈 피방울 · B19 | 플레이어, 발자국 사냥개, 회수칼 투척수 |
| 혈인·집행·치명 접촉 · A04/B14/B15 | 플레이어와 공격·표식 대상의 예시 |
| 나머지 플레이어 효과 | 플레이어와 항목별 스킬 아이콘·기존 효과 소재 |

시전자 이미지는 맥락·비례·재질을 참고하기 위한 것이며 **결과물에 몬스터나 플레이어 본체를 그리라는 뜻은 아닙니다.** 각 TXT의 ‘레퍼런스 해석’에 역할을 명시했습니다. `manifest.json`의 `reference_subjects`에 경로·이름·역할을 기록하고 `reference_context`에 용도를 적었습니다. 기존 PNG를 정수 배율로 배치한 비교판이며 생성 도구는 사용하지 않았습니다.

레퍼런스를 다시 만들려면 `python3 frontend/art-source/effect-image-plan/prepare_references.py`를 실행합니다. Pillow와 한글 폰트가 필요하며, `--only 07-gatekeeper-slam`처럼 한 항목만 다시 만들 수도 있습니다. 이 명령은 기존 자산을 비교판으로 배치하며 게임 자산이나 프롬프트를 덮어쓰지 않습니다.

## A · 전용 소재 제작 권장

| ID · 소재 | 셀당 픽셀 | 셀 수 · 방식 | 배열 | 최종 시트 | 프롬프트 | 첨부 레퍼런스 |
| --- | --- | --- | --- | --- | --- | --- |
| 01-saw-throw · 톱날 투척 | 64×64 | 1 · 단일 | 1열×1행 | 64×64 | [TXT](frontend/art-source/effect-image-plan/prompts/01-saw-throw.txt) | [PNG](frontend/art-source/effect-image-plan/references/01-saw-throw.png) |
| 02-ember-bloom · 잿불 꽃 | 64×64 | 6 · 일회성 | 3열×2행 | 192×128 | [TXT](frontend/art-source/effect-image-plan/prompts/02-ember-bloom.txt) | [PNG](frontend/art-source/effect-image-plan/references/02-ember-bloom.png) |
| 03-gravity-core · 중력 우물 중심부 | 64×64 | 4 · 반복 | 2열×2행 | 128×128 | [TXT](frontend/art-source/effect-image-plan/prompts/03-gravity-core.txt) | [PNG](frontend/art-source/effect-image-plan/references/03-gravity-core.png) |
| 04-blood-seal · 혈인 표식 | 32×32 | 1 · 단일 | 1열×1행 | 32×32 | [TXT](frontend/art-source/effect-image-plan/prompts/04-blood-seal.txt) | [PNG](frontend/art-source/effect-image-plan/references/04-blood-seal.png) |
| 05-bomb-explosion · 공용 화염 폭발 중심부 | 64×64 | 6 · 일회성 | 3열×2행 | 192×128 | [TXT](frontend/art-source/effect-image-plan/prompts/05-bomb-explosion.txt) | [PNG](frontend/art-source/effect-image-plan/references/05-bomb-explosion.png) |
| 06-smite-impact · 벼락·연쇄 번개 착탄 | 32×32 | 4 · 일회성 | 2열×2행 | 64×64 | [TXT](frontend/art-source/effect-image-plan/prompts/06-smite-impact.txt) | [PNG](frontend/art-source/effect-image-plan/references/06-smite-impact.png) |
| 07-gatekeeper-slam · 수문장 내려찍기 중심 파열 | 64×64 | 4 · 일회성 | 2열×2행 | 128×128 | [TXT](frontend/art-source/effect-image-plan/prompts/07-gatekeeper-slam.txt) | [PNG](frontend/art-source/effect-image-plan/references/07-gatekeeper-slam.png) |
| 08-gatekeeper-crack · 수문장 지면 균열 조각 | 64×32 | 4 · 일회성 | 2열×2행 | 128×64 | [TXT](frontend/art-source/effect-image-plan/prompts/08-gatekeeper-crack.txt) | [PNG](frontend/art-source/effect-image-plan/references/08-gatekeeper-crack.png) |
| 09-local-flame · 몸·검·지면 공용 국소 불꽃 | 16×32 | 4 · 반복 | 2열×2행 | 32×64 | [TXT](frontend/art-source/effect-image-plan/prompts/09-local-flame.txt) | [PNG](frontend/art-source/effect-image-plan/references/09-local-flame.png) |
| 10-warden-chain · 간수 사슬 고리 소재 | 32×16 | 1 · 단일 | 1열×1행 | 32×16 | [TXT](frontend/art-source/effect-image-plan/prompts/10-warden-chain.txt) | [PNG](frontend/art-source/effect-image-plan/references/10-warden-chain.png) |
| 11-mark-arrow · 눈표 전용 표식 화살 | 24×48 | 1 · 단일 | 1열×1행 | 24×48 | [TXT](frontend/art-source/effect-image-plan/prompts/11-mark-arrow.txt) | [PNG](frontend/art-source/effect-image-plan/references/11-mark-arrow.png) |
| 12-life-anchor · 생명의 닻 | 32×48 | 1 · 단일 | 1열×1행 | 32×48 | [TXT](frontend/art-source/effect-image-plan/prompts/12-life-anchor.txt) | [PNG](frontend/art-source/effect-image-plan/references/12-life-anchor.png) |

## B · 선택 보강

회복·출혈·일반 치명 접촉 소재는 실제 발생 이벤트에 연결했습니다. 회복 입자는 350ms 간격으로 제한합니다. 작은 독 기포·수호 구슬 등은 현재 코드로도 읽히므로 생성 우선순위가 낮습니다.

| ID · 소재 | 셀당 픽셀 | 셀 수 · 방식 | 배열 | 최종 시트 | 프롬프트 | 첨부 레퍼런스 |
| --- | --- | --- | --- | --- | --- | --- |
| 13-blink-rift · 돌격 공간 균열 | 32×64 | 6 · 일회성 | 3열×2행 | 96×128 | [TXT](frontend/art-source/effect-image-plan/prompts/13-blink-rift.txt) | [PNG](frontend/art-source/effect-image-plan/references/13-blink-rift.png) |
| 14-execution-cross · 집행 교차 섬광 | 64×64 | 4 · 일회성 | 2열×2행 | 128×128 | [TXT](frontend/art-source/effect-image-plan/prompts/14-execution-cross.txt) | [PNG](frontend/art-source/effect-image-plan/references/14-execution-cross.png) |
| 15-critical-impact · 치명타 접촉 섬광 | 32×32 | 4 · 일회성 | 2열×2행 | 64×64 | [TXT](frontend/art-source/effect-image-plan/prompts/15-critical-impact.txt) | [PNG](frontend/art-source/effect-image-plan/references/15-critical-impact.png) |
| 16-healing-mote · 회복·재생 공용 작은 입자 | 16×16 | 4 · 일회성 | 2열×2행 | 32×32 | [TXT](frontend/art-source/effect-image-plan/prompts/16-healing-mote.txt) | [PNG](frontend/art-source/effect-image-plan/references/16-healing-mote.png) |
| 17-shroom-teleport-mist · 버섯 순간이동 포자 연무 | 32×32 | 4 · 일회성 | 2열×2행 | 64×64 | [TXT](frontend/art-source/effect-image-plan/prompts/17-shroom-teleport-mist.txt) | [PNG](frontend/art-source/effect-image-plan/references/17-shroom-teleport-mist.png) |
| 18-poison-bubble · 중독·독 장판 공용 기포 | 16×16 | 4 · 일회성 | 2열×2행 | 32×32 | [TXT](frontend/art-source/effect-image-plan/prompts/18-poison-bubble.txt) | [PNG](frontend/art-source/effect-image-plan/references/18-poison-bubble.png) |
| 19-bleed-droplet-variants · 출혈 피방울 변형 | 16×16 | 4 · 변형 모음 | 2열×2행 | 32×32 | [TXT](frontend/art-source/effect-image-plan/prompts/19-bleed-droplet-variants.txt) | [PNG](frontend/art-source/effect-image-plan/references/19-bleed-droplet-variants.png) |
| 20-guardian-orb · 수호 구슬 본체 | 24×24 | 1 · 단일 | 1열×1행 | 24×24 | [TXT](frontend/art-source/effect-image-plan/prompts/20-guardian-orb.txt) | [PNG](frontend/art-source/effect-image-plan/references/20-guardian-orb.png) |

## 항목별 제작 이유와 적용 경계


### 01-saw-throw · 톱날 투척

현재 톱니 다각형·내부 원·선으로 그리는 플레이어용 원판입니다. 적 wheel 이미지와 구별되는 형태를 제작합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **64×64px**, 1셀, 단일.
- 근거: [frontend/src/skillZoneFx.js:271](frontend/src/skillZoneFx.js#L271).

### 02-ember-bloom · 잿불 꽃

현재 확장 원과 방사선입니다. 화염 꽃잎이 펼쳐졌다 부서지는 고유 형태가 필요합니다.

- 생성 원본 요청: **1536×1024px**. 최종 셀 **64×64px**, 6셀, 일회성 · 총 360ms 권장.
- 근거: [frontend/src/skillZoneFx.js:417](frontend/src/skillZoneFx.js#L417), [frontend/src/skillZoneFx.js:426](frontend/src/skillZoneFx.js#L426).
- 프레임 순서: 작은 흰 불씨와 짧은 불꽃 봉오리가 나타납니다 → 불꽃 혀 6개가 중심에서 갈라지기 시작합니다 → 꽃잎이 바깥으로 길게 벌어집니다 → 꽃잎이 가장 크게 펼쳐지되 서로 붙지 않습니다 → 끝부분이 작은 잿불 조각으로 끊어집니다 → 소수의 짧은 잿불만 남습니다. 완전히 빈 프레임은 만들지 마세요.

### 03-gravity-core · 중력 우물 중심부

현재 수축 곡선과 중심 원입니다. 중심만 제작하고 실제 흡입 범위와 입자 이동은 코드로 유지합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **64×64px**, 4셀, 반복 · 총 400ms 권장.
- 근거: [frontend/src/skillZoneFx.js:289](frontend/src/skillZoneFx.js#L289).
- 프레임 순서: 세 개의 열린 나선 조각이 기본 곡률을 이룹니다 → 각 조각의 안쪽 끝이 핵 쪽으로 조금 더 휩니다 → 휘어진 부분이 조각의 중간으로 흐르고 끝이 짧아집니다 → 다음 첫 프레임으로 자연스럽게 이어지도록 기본 곡률로 돌아갑니다.

### 04-blood-seal · 혈인 표식

현재 원과 마름모입니다. 적 몸에 겹치는 짧은 핏빛 문양을 제작합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **32×32px**, 1셀, 단일.
- 근거: [frontend/src/skillZoneFx.js:356](frontend/src/skillZoneFx.js#L356), [frontend/src/skillBook.js:107](frontend/src/skillBook.js#L107).

### 05-bomb-explosion · 공용 화염 폭발 중심부

폭탄병을 기준으로 쓰는 공용 폭발은 현재 그라디언트·섬광·방사선입니다. 충격파와 판정 경계는 별도로 유지합니다.

- 생성 원본 요청: **1536×1024px**. 최종 셀 **64×64px**, 6셀, 일회성 · 총 480ms 권장.
- 근거: [frontend/src/mapdraw.js:1764](frontend/src/mapdraw.js#L1764), [frontend/src/mapdraw.js:1272](frontend/src/mapdraw.js#L1272).
- 프레임 순서: 작고 밝은 백색 접촉 섬광이 나타납니다 → 옅은 노랑의 두꺼운 중심 덩어리가 생깁니다 → 주황 화염 덩어리가 바깥으로 빠르게 벌어집니다 → 가장 큰 폭발 형태가 여러 갈래로 갈라집니다 → 중심이 비워지고 몇 개의 짧은 화염 조각만 남습니다 → 소수의 작은 잿불만 남습니다. 완전히 빈 프레임은 만들지 마세요.

### 06-smite-impact · 벼락·연쇄 번개 착탄

벼락과 연쇄 번개는 선으로 그립니다. 경로는 유지하고 접점의 전기 섬광만 추가합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **32×32px**, 4셀, 일회성 · 총 200ms 권장.
- 근거: [frontend/src/mapdraw.js:1791](frontend/src/mapdraw.js#L1791), [frontend/src/mapdraw.js:1780](frontend/src/mapdraw.js#L1780).
- 프레임 순서: 작은 전기 불씨가 응축됩니다 → 짧은 꺾인 가지 세 개가 나타납니다 → 가장 날카롭고 밝은 착탄 형태가 됩니다 → 가지 끝이 끊어지고 작은 전기 조각이 남습니다.

### 07-gatekeeper-slam · 수문장 내려찍기 중심 파열

gatekeeperSlam은 art 식별자가 있지만 PNG 없이 특수 도형 분기로 렌더링됩니다. 차가운 석재 충격 중심을 제작합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **64×64px**, 4셀, 일회성 · 총 160ms 권장.
- 근거: [frontend/src/mapdraw.js:958](frontend/src/mapdraw.js#L958), [frontend/src/mapdraw.js:961](frontend/src/mapdraw.js#L961), [backend/src/game/bestiary.js:679](backend/src/game/bestiary.js#L679).
- 프레임 순서: 작은 청백색 접촉점과 짧은 균열이 생깁니다 → 중앙이 갈라지며 굵은 돌조각이 들립니다 → 돌조각 다섯 개가 가장 넓게 벌어집니다 → 작은 돌조각과 짧은 잔광만 남습니다.

### 08-gatekeeper-crack · 수문장 지면 균열 조각

gatekeeperCrack은 현재 사각 조각과 선·마름모를 반복합니다. 가변 길이를 따라 배치할 짧은 균열 소재입니다.

- 생성 원본 요청: **1024×512px**. 최종 셀 **64×32px**, 4셀, 일회성 · 총 160ms 권장.
- 근거: [frontend/src/mapdraw.js:971](frontend/src/mapdraw.js#L971), [backend/src/game/bestiary.js:683](backend/src/game/bestiary.js#L683).
- 프레임 순서: 중앙 가로 축에 가는 청백색 금이 생깁니다 → 금 주변의 작은 암석 가장자리가 벌어집니다 → 가장 크게 갈라진 틈과 짧은 옆 균열이 나타납니다 → 틈이 좁아지고 짧은 잔광과 암석 조각이 남습니다.

### 09-local-flame · 몸·검·지면 공용 국소 불꽃

기존 길쭉한 공격용 화염과 별개인 작은 부착 불꽃입니다. 점화·피의 연료·화상·잔류 화염이 공유합니다.

- 생성 원본 요청: **512×1024px**. 최종 셀 **16×32px**, 4셀, 반복 · 총 320ms 권장.
- 근거: [frontend/src/skillZoneFx.js:42](frontend/src/skillZoneFx.js#L42), [frontend/src/mapdraw.js:481](frontend/src/mapdraw.js#L481), [frontend/src/mapdraw.js:690](frontend/src/mapdraw.js#L690), [frontend/src/mapdraw.js:1255](frontend/src/mapdraw.js#L1255), [frontend/src/mapdraw.js:1796](frontend/src/mapdraw.js#L1796).
- 프레임 순서: 끝이 약간 왼쪽으로 휜 기본 불꽃입니다 → 같은 밑동에서 끝이 위로 곧게 올라옵니다 → 끝이 오른쪽으로 휘고 짧은 곁불이 나타납니다 → 끝이 낮아지며 다시 왼쪽으로 향해 첫 프레임으로 이어집니다.

### 10-warden-chain · 간수 사슬 고리 소재

현재 곡선과 갈색 점선입니다. 곡선 경로를 따라 놓을 실체 있는 금속 고리만 제작합니다.

- 생성 원본 요청: **1024×512px**. 최종 셀 **32×16px**, 1셀, 단일.
- 근거: [frontend/src/mapdraw.js:1160](frontend/src/mapdraw.js#L1160), [backend/src/game/bestiary.js:649](backend/src/game/bestiary.js#L649).

### 11-mark-arrow · 눈표 전용 표식 화살

현재 바늘비와 같은 도형 소검입니다. 눈표의 투사체를 구별할 수 있는 표식 화살을 제작합니다.

- 생성 원본 요청: **768×1536px**. 최종 셀 **24×48px**, 1셀, 단일.
- 근거: [frontend/src/skillZoneFx.js:243](frontend/src/skillZoneFx.js#L243), [frontend/src/skillBook.js:48](frontend/src/skillBook.js#L48).

### 12-life-anchor · 생명의 닻

실제 bookVisuals가 생성하며 현재 선으로 그리는 귀환 위치 닻입니다. 위치 표식 본체만 제작합니다.

- 생성 원본 요청: **1024×1536px**. 최종 셀 **32×48px**, 1셀, 단일.
- 근거: [frontend/src/mapdraw.js:879](frontend/src/mapdraw.js#L879), [frontend/src/skillCasts.js:285](frontend/src/skillCasts.js#L285).

### 13-blink-rift · 돌격 공간 균열

현재 마름모 균열과 도형·기존 기사 잔영입니다. 중심 균열만 선택적으로 교체합니다.

- 생성 원본 요청: **768×1024px**. 최종 셀 **32×64px**, 6셀, 일회성 · 총 360ms 권장.
- 근거: [frontend/src/skillZoneFx.js:363](frontend/src/skillZoneFx.js#L363), [frontend/src/skillZoneFx.js:372](frontend/src/skillZoneFx.js#L372), [frontend/src/mapdraw.js:1751](frontend/src/mapdraw.js#L1751).
- 프레임 순서: 세로로 짧고 가는 밝은 금이 나타납니다 → 금이 위아래로 길어지고 중앙 틈이 열립니다 → 얇은 틈과 양옆 파열면이 명확히 열린 상태입니다 → 중앙 틈은 유지되고 양옆 가장자리만 조금 일렁입니다 → 틈이 위아래 끝부터 닫히며 짧아집니다 → 가운데의 짧은 금과 작은 파열 조각만 남습니다.

### 14-execution-cross · 집행 교차 섬광

현재 굵은 X자 두 선입니다. 중심 교차부를 보강하는 선택적 전용 섬광입니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **64×64px**, 4셀, 일회성 · 총 240ms 권장.
- 근거: [frontend/src/skillZoneFx.js:421](frontend/src/skillZoneFx.js#L421).
- 프레임 순서: 첫 대각선 칼자국이 짧게 나타납니다 → 반대 대각선이 교차해 가는 X자가 됩니다 → 두 축이 길어지고 중심 교차부가 가장 밝아집니다 → 축이 짧게 끊어지고 중심의 작은 잔광이 남습니다.

### 15-critical-impact · 치명타 접촉 섬광

일반 치명타는 현재 일반 impact와 같은 표시를 사용합니다. 별도 치명타 감지·표시 연결이 필요한 새 피드백 제안입니다. 기존 burst:crit 원은 일반 치명타가 아니라 치명 폭발(critBurst)이며 A05를 공유합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **32×32px**, 4셀, 일회성 · 총 200ms 권장.
- 근거: [frontend/src/frameUpdater.js:49](frontend/src/frameUpdater.js#L49), [backend/src/game/enemies.js:1490](backend/src/game/enemies.js#L1490).
- 프레임 순서: 짧고 가는 대각선 접촉선이 나타납니다 → 접촉선 중심에서 작은 날 세 개가 튑니다 → 날과 중심이 가장 강한 비대칭 파열을 만듭니다 → 짧은 칼자국 두 조각만 남습니다.

### 16-healing-mote · 회복·재생 공용 작은 입자

회복 이벤트는 있지만 전용 입자 렌더 분기는 없습니다. 실제 연결 작업이 추가로 필요한 새 피드백 제안입니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **16×16px**, 4셀, 일회성 · 총 400ms 권장.
- 근거: [frontend/src/canvas.js:67](frontend/src/canvas.js#L67), [frontend/src/skillBook.js:176](frontend/src/skillBook.js#L176), [frontend/src/mapdraw.js:1716](frontend/src/mapdraw.js#L1716).
- 프레임 순서: 아주 작은 민트색 불씨가 나타납니다 → 짧은 십자 날이 생깁니다 → 십자 날이 가장 분명해지고 중심이 흰색으로 밝아집니다 → 짧은 민트 조각 두 개로 줄어듭니다.

### 17-shroom-teleport-mist · 버섯 순간이동 포자 연무

현재 경로 위 원과 출발·도착 원입니다. 이동 경로는 코드로 유지하며 작은 포자 퍼프만 보강합니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **32×32px**, 4셀, 일회성 · 총 320ms 권장.
- 근거: [frontend/src/mapdraw.js:1516](frontend/src/mapdraw.js#L1516).
- 프레임 순서: 작은 포자 덩어리 하나가 응축됩니다 → 세 갈래의 얇은 연무 조각으로 벌어집니다 → 조각이 가장 넓게 갈라지고 사이가 투명해집니다 → 작은 포자 몇 개와 짧은 연무 끝만 남습니다.

### 18-poison-bubble · 중독·독 장판 공용 기포

현재 작은 원형 기포로 기능합니다. 기존 점액 소재의 편집으로 충분하면 생성하지 않아도 되는 선택 보강입니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **16×16px**, 4셀, 일회성 · 총 400ms 권장.
- 근거: [frontend/src/mapdraw.js:653](frontend/src/mapdraw.js#L653), [frontend/src/mapdraw.js:1129](frontend/src/mapdraw.js#L1129).
- 프레임 순서: 작은 기포가 생깁니다 → 같은 중심에서 조금 커지고 밝은 강조점이 보입니다 → 기포 가장자리가 세 조각으로 갈라집니다 → 작은 보라 조각 세 개만 남습니다.

### 19-bleed-droplet-variants · 출혈 피방울 변형

출혈은 게임 규칙에 있지만 전용 표시 분기는 없습니다. 새 피드백 연결이 필요한 선택 보강이며 네 셀은 애니메이션이 아닙니다.

- 생성 원본 요청: **1024×1024px**. 최종 셀 **16×16px**, 4셀, 변형 모음.
- 근거: [frontend/src/skillBook.js:71](frontend/src/skillBook.js#L71).
- 셀들은 서로 다른 피방울 모양이며 연속 동작이 아닙니다. 낙하와 페이드는 코드로 처리합니다.

### 20-guardian-orb · 수호 구슬 본체

현재 두 개의 원으로 충분히 표현됩니다. 보석 질감을 원할 경우에만 생성할 선택 소재입니다.

- 생성 원본 요청: **1536×1536px**. 최종 셀 **24×24px**, 1셀, 단일.
- 근거: [frontend/src/mapdraw.js:471](frontend/src/mapdraw.js#L471), [frontend/src/mapdraw.js:535](frontend/src/mapdraw.js#L535).

## 증강 스프라이트

이 절의 29~44번은 생성 원본을 받았습니다. 최신 개별 상태는 Web UI에서 확인할 수 있습니다.

| ID | 증강 | 유형 | 셀 · 프레임 | 비고 |
| --- | --- | --- | --- | --- |
| `29-mini-sword-saint` | 보스 친구 · `miniBossFriend` | 몸체 | 32×42 · 6프레임 루프 (192×42) | 프로토타입 참고: 기존 검성(swordsaint.png) + 플레이어 기사 비례 |
| `30-soul-doll` | 적 아군화 · `allyConvert` | 몸체 | 24×28 · 4프레임 루프 (96×28) | 프로토타입 참고: 랜턴·청백색 검기 재질 |
| `31-meteor-sword-fall` | 운석 내려찍기 · `meteorSlam` | 이펙트 | 48×64 · 6프레임 1회 (288×64) | 낙하 3 + 착지 충격 3, 검마다 위치·시작 시점은 코드 |
| `32-gambler-chest` | 도박사의 상자 · `gamblerChest` | 아이콘 | 28×28 · 4프레임 1회 (112×28) | 현재 mapdraw.js 캔버스 사각형 대체, 닫힘→열림 |
| `33-space-defense-shield` | 우주 방위대 · `spaceDefense` | 몸체 | 24×48 · 정적 | 프로토타입 참고: 기존 검 + 방패 파열 재질, 폭 2배 방패형 칼날 |
| `34-firework-burst` | 폭죽 칼날 · `fireworkBlade` | 이펙트 | 64×64 · 6프레임 1회 (384×64) | 다색 방사 폭발, 범위 테두리 없음 |
| `35-blade-tempest-swirl` | 칼바람 회오리 · `bladeTempest` | 이펙트 | 96×96 · 6프레임 반복 (576×96) | 끊어진 검풍 호만 사용, 일반 테두리 오라 금지(EFFECT_DESIGN.md) |
| `36-sword-wall-prison` | 검벽 감옥 · `swordWallPrison` | 이펙트 | 96×96 · 6프레임 반복 (576×96) | 곧게 선 칼날 고리, 물리적 벽으로 표현(빛무리 오라 금지) |
| `37-giant-sword-shards` | 거대 검 해방 · `giantShatter` | 이펙트 | 96×96 · 6프레임 1회 (576×96) | 검이 부서지는 폭발, 날아가는 파편은 기존 소재 |
| `38-ignite-fusion-blast` | 점화 핵융합 · `igniteFusion` | 이펙트 | 80×80 · 6프레임 1회 (480×80) | 두 불꽃이 부딪혀 주황·흰 폭발 |
| `39-infighting-mark` | 적 내분 · `enemyInfighting` | 아이콘 | 16×16 · 4프레임 반복 (64×16) | 적 머리 위 교차한 검과 소용돌이 표식 |
| `40-giant-boulder` | 거대 바위 · `giantBoulder` | 몸체 | 64×64 · 6프레임 반복 (384×64) | 프로토타입 참고: 기존 파편 재질, 굴러가는 바위 |
| `41-cat-paw-slam` | 고양이 주먹 · `catPunch` | 이펙트 | 96×96 · 6프레임 1회 (576×96) | 거대한 고양이 발 내려찍기 + 착지 충격 |
| `42-meteor-rock` | 유성 걸음 · `meteorStep` | 이펙트 | 64×64 · 6프레임 1회 (384×64) | 불타는 바위 운석, 31번(검 낙하)과 별개 |
| `43-space-rift-slash` | 공간 베기 · `spaceSlash` | 이펙트 | 96×32 · 6프레임 1회 (576×32) | 가로 보라색 공간 균열 띠, 코드가 회전 |
| `44-mystery-box` | 수상한 상자 · `mysteryBoxAddict` | 아이콘 | 28×28 · 4프레임 1회 (112×28) | 32번 황금 상자의 변형(보라색 물음표) |
| `85-shuriken-blade` | 수리검 변형 · `shurikenForm` | 몸체 | 32×32 · 4프레임 반복 (128×32) | 프로토타입 참고. 검날 네 개로 된 회전 표창 |
| `86-nunchuck-blade` | 쌍절곤 회전 · `nunchuckSpin` | 몸체 | 16×40 · 정적 | 프로토타입 참고. 짧은 검 + 사슬 한 칸 |
| `87-holy-light-sword` | 십자 성검 · `crossHolyBlades` | 몸체 | 18×50 · 정적 | 프로토타입 참고. 기존 검과 같은 크기, 흰색·금색 빛 |
| `88-glass-shatter` | 유리 검 · `glassSword` | 이펙트 | 64×64 · 6프레임 1회 (384×64) | 유리 검이 깨져 흩어지는 파편 |
| `314-glass-sword` | 유리 검 · `glassSword` | 무기 | 18×50 · 4프레임 상태 (72×50) | 투명 유리 본검. 적중 수에 따라 금 가는 4단계(깨짐은 `88-glass-shatter` 재사용) |
| `89-coin-burst` | 돼지 저금통 · `damagePiggyBank` | 이펙트 | 64×64 · 6프레임 1회 (384×64) | 저금통이 터지며 금화가 흩어짐 |
| `90-shadow-clone-blade` | 그림자 분신검 · `shadowCloneBlade` | 몸체 | 18×50 · 정적 | 프로토타입 참고. 기존 검과 같은 크기, 어두운 색 |
| `91-rear-guard-wing` | 후방 호위 날개 · `rearGuardWings` | 몸체 | 16×40 · 정적 | 프로토타입 참고. 깃털 모양 칼날 |
| `92-shield-satellite` | 방패 위성 · `shieldSatellite` | 몸체 | 24×24 · 정적 | 프로토타입 참고. 가장자리가 칼날인 둥근 방패 |
| `93-moon-blade-crescent` | 달빛 칼날 · `moonBlade` | 이펙트 | 48×48 · 6프레임 반복 (288×48) | 달빛 색 초승달 검기, 궤도는 코드 |
| `94-magnet-mark` | 자석 검 · `magneticSword` | 아이콘 | 16×16 · 4프레임 반복 (64×16) | 끌려오는 적 머리 위 말굽자석 표식 |
| `95-defused-mine` | 지뢰 해체반 · `mineDefuser` | 이펙트 | 24×24 · 4프레임 반복 (96×24) | 점등이 깜빡이는 작은 지뢰 |
| `96-elemental-reaction` | 원소 반응 · `overloadReact` `meltReact` `superconductReact` `triElementBlast` | 이펙트 | 64×64 · 6열×4행 24프레임 1회 (384×256) | 행: 과부하(주황·보라) / 융해(주황·청록) / 초전도(청록·보라) / 삼원소 |
| `97-stagger-mark` | 보스 기절·방어 붕괴 · `bossStagger` `shieldBreaker` | 아이콘 | 20×20 · 4프레임 1회 후 유지 (80×20) | 적 머리 위 금이 간 방패 표식 |
| `98-explosive-barrel` | 자폭 배럴 · `explosiveBarrel` | 몸체 | 24×32 · 정적 | 붉은 띠·위험 표시·뚜껑 폭약통, 폭발은 05-bomb-explosion 재사용 |
| `99-invuln-bell` | 무적의 종 · `invulnBell` | 몸체 | 28×32 · 5프레임 1회 (140×32) | 받침대 위 밝은 황동 아군 종, 타격 시 짧은 울림. 적 bell.png·resobell.png와 다르게 그림 |
| `100-jump-pad` | 점프대·거대화 패드 · `jumpPad` `giantPad` | 몸체 | 40×40 · 4열×2행 8프레임 반복 (160×80) | 행: 점프대(청록) / 거대화 패드(노랑), 쉐브론 맥동 |
| `213-energy-drink-can` | 에너지 드링크 · `energyDrink` | 아이콘 | 20×28 · 4프레임 반복 (80×28) | 바닥에 떨어지는 음료 캔 구슬, 반짝임이 위에서 아래로 훑음 |
| `214-buff-roulette-wheel` | 랜덤 버프 룰렛 · `buffRoulette` | 아이콘 | 28×28 · 4프레임 반복 (112×28) | 플레이어 위에 뜨는 네 칸 룰렛, 적 `effects/wheel.png`와 별개 |
| `215-fate-coin-flip` | 운명의 동전 · `fateCoin` | 이펙트 | 24×24 · 6프레임 1회 (144×24) | 공중에서 뒤집히는 금화, 앞면으로 끝남. `89-coin-burst`(폭발)와 별개 |
| `302-electrified-charge-mark` | 대전 · `electrified` | 아이콘 | 16×16 · 4프레임 반복 (64×16) | 대전된 적 머리 위에 뜨는 황백색 번개 표식, 번쩍임 반복. `94-magnet-mark`·`102-summoner-command-mark`와 같은 표식 크기 |
| `303-umbrella-canopy` | 우산 아래 · `underUmbrella` | 이펙트 | 40×40 · 정적 | 칼날 비가 내리는 동안 플레이어 위에 씌우는, 위에서 본 작은 우산 캐노피 |

새 제작 없이 기존 소재를 재사용하는 항목:

- 보스 소환권 · `bossSummonTicket`: 기존 보스 등장 연출을 그대로 사용합니다.
- 고속도로 질주 · `highwayDash`: 기존 대시 잔상·구역 그리기를 사용합니다.
- 자석맨 · `magnetMan`: 적의 기존 투사체 스프라이트가 궤도를 돕니다.
- 무기 도둑 · `weaponThief` 파동: 기존 검기 파동 그림을 사용합니다.
- 가위바위보 검 · `rpsSword` 형태: 기존 검 그림의 크기만 바꿔 씁니다.
- 검의 합창 · `swordChorus` 합쳐진 칼날: 기존 칼날 그림을 확대해 씁니다.
- 포탑 지원 사격 · `turretSupportFire`: `effects/crescent.png` 검기를 사용합니다. 궤도 이탈 · `twinOrbitDetour`, 던져 세우기 · `throwTurret`, 미끼 포탑 · `decoyTurret`: 기존 검·포탑 그림과 코드 원으로 그립니다.
- 갈라진 땅 · `crackedEarth`: `effects/08-gatekeeper-crack.png`, 지진 줄기 · `quakeLine`: `effects/07-gatekeeper-slam.png`를 사용합니다. 겹치는 진동 · `doubleTremor`, 모아 찍기 · `chargedSlam`: 기존 경고 고리와 코드 고리로 그립니다.
- 남는 검흔 · `lingeringScar`: `skills/cross-scar.png`, 새겨진 X · `carvedX`: `effects/14-execution-cross.png`를 키워 사용합니다. 벌어진 상처 · `openWound`: 색을 바꾼 선 구역입니다.
- 바늘 교차 · `crossNeedleBurst`, 돌아오는 바늘 · `returningNeedles`, 박힌 바늘 · `embeddedNeedles`: 바늘 비와 같은 코드 바늘 선(`skills/needle-rain.png` 참고)으로 그립니다.
- 바늘 폭우 · `needleDownpour`: `304-needle-downpour-pixel-redraw`의 24×32 낙하 바늘과 착지 섬광을 사용합니다. 굴러가는·끌어오는·커지는 톱날 · `sawRoll`/`sawRecallSlide`/`sawGrow`: `01-saw-throw`, 톱니 출혈 · `sawBleed`: `19-bleed-droplet-variants`를 사용합니다. 그치지 않는 비 · `endlessRain`, 돌아오는 톱날 · `sawReturn`, 발도 연계·잔흔·반격 · `iaidoChain`/`iaidoTrail`/`iaidoCounter`, 멈춘 시간 · `iaidoTimeSlow`, 실 꿰기 · `threadBind`: 코드 선·원으로 그립니다.
- 톱날 둥지 · `sawNest`: `01-saw-throw`를 2배로, 절대 패링 · `parryAbsolute`: `effects/impact.png`, 위성 투창 · `satelliteThrow`: `sabre.png`를 비행 경로에 그립니다. 투사체 반사 · `parryShotReflect`, 되갚음 · `parryPayback`, 둥근 검벽 · `roundWall`, 뿌리 내린 팽이 · `rootedTop`, 벼랑 끝 포효 · `brinkRoar`: 기존 투사체·코드 원·바람 커튼으로 그립니다.
- 돌격 강하 · `comboBlinkSlam`: `13-blink-rift`와 착지 충격(B13 + A06/A07)을 사용합니다. 불사조의 깃털 · `phoenixFeather`: 부활 순간에 `119-deflect-impact-animation`, 무적 시간에 보호막 거품을 씁니다. 보호막 몰빵 · `shieldDump`: 기존 보호막 그림을 씁니다. 찌르기 돌진·질풍 발도·부메랑 튕겨치기·교차 바늘 사출 · `comboThrustDash`/`comboIaidoDash`/`comboThrustBoomerang`/`comboCrossNeedle`, 스킬 궤적 저장 · `skillEchoMark`: 코드 선·원으로 그립니다. 쌍검 포탑·미끼 포탑 전환 · `comboTwinTurret`/`comboDecoyTurret`: 기존 검 포탑 칼날을 씁니다.
- 그림자 함정 · `shadowTrap`: `effects/seed-trap.png`를 짙은 보라로 재색칠합니다.
- 모닥불 · `campfire`: `effects/09-local-flame.png`를 사용합니다.
- 아군 말뚝 · `allyStake`: `pixel/stake.png`를 아군용 파랑으로 재색칠합니다.
- 힘의 구역 · `powerZone`, 바닥 그리기 · `floorDrawing`: 코드로 그립니다.
- 전류 연결 · `currentLink`, 돌격 번개 · `blinkLightning`: 불꽃은 `effects/06-smite-impact.png`, 연결선은 코드로 그립니다.
- 자폭 · `selfDestruct`: 기존 시체 폭발 소재를 사용합니다.
- 공명 종 · `resonanceBell`: 기존 치명타 폭발 소재를 사용합니다.
- 레이저 포인터 · `laserPointer`, 탄성 팔 · `elasticArm`, 칼끝 낚시 · `tipFishing`: 선형 구역과 코드로 그리는 선을 사용합니다.
- 검 복제 벌레 · `bladeCloneBug`: 기존 검 그림의 크기만 바꿔 씁니다.
- 시곗바늘 · `clockHands`: 선형 구역으로 처리합니다.
- 부메랑 핑퐁 · `boomerangPingPong`: 기존 부메랑 칼날 스프라이트를 사용합니다.
- 부메랑 분열 · `boomerangSplit`: 비행하는 파편에 청백색 `effects/glass.png`를 재사용합니다.
- 분신 군단 · `decoyLegion`: 기존 분신 스프라이트를 사용합니다.
- 포탑 반란 · `turretRebellion`: 기존 포탑 스프라이트를 사용합니다.
- 경험치 폭탄 · `xpBomb`: 기존 경험치 구슬을 사용합니다.
- 방벽 반사기 · `barrierReflector`: 기존 방벽 시각 효과를 사용합니다.
- 중력 장난감 · `gravityToy`, 거울의 방 · `mirrorRoom`, 사격 배신 · `shotBetrayal`: 코드로 그리거나 지금은 별도 그림이 없습니다.
- 보석 세공사 · `gemcutter`: 기존 정예 구슬을 금색으로 물들여 씁니다.
- 디스코볼 · `discoBall`: 선형 구역으로 처리합니다.
- 폭주 열차 · `runawayTrain`, 음속 폭발 · `sonicBlast`, 원소술사 · `elementalist`, 가속 구역 · `accelZone`: 원형 구역과 정원 구역을 사용합니다.
- 신의 쳐내기 · `godParry`: 기존 튕겨내기 적중 표식을 사용합니다.
- 미니 나 · `miniMe`, 혼돈의 검 · `chaosBlade`: 크기를 줄인 기존 사브르 칼날을 씁니다. 미니 게임 · `ringMiniGame`: 코드로 그린 고리(giantPad 방식)입니다. 부메랑 공중 정지 · `boomerangHover`, 칼날 회오리 연계 · `comboBoomerangSaw`: 코드 원·소용돌이 구역으로 그립니다. 고양이 소환 · `catSpirit`: `41-cat-paw-slam`을 작게 그립니다. 그림자 군단 · `shadowLegion`: `30-soul-doll`을 사용합니다. 거대 보석 · `giantGem`: `pixel/xp-gem.png`를 키워 씁니다. 돌진 베기 잔상 · `dashPathEcho`: `skills/afterimage.png`를 사용합니다. 보스 변신 · `bossTransform`, 적 축소기 · `enemyShrinker`, 도깨비 방망이 · `goblinClub`, 피의 복권 · `bloodLottery`: 기존 크기 변화·밀치기·적중 표시만 씁니다.
- 복사 붙여넣기 · `copyPaste`: 30번 영혼 인형을 사용합니다.
- 공포의 시선 · `fearGaze`, 시간 순환 · `timeLoop`, 속도 전환 · `speedSwitch`, 춤추는 시간 · `danceTime`, 순간이동 타격 · `teleportStrike`: 코드로 그리거나 지금은 별도 그림이 없습니다.
- 허수아비 파티 · `scarecrowParty`: 기존 분신 기사를 사용합니다.
- 폭탄 배달부 · `bombCourier`: 원형 구역으로 처리하며 기존 폭탄 소재를 쓸 수 있습니다.
- 용의 숨결 · `dragonBreath`: 부채꼴 구역으로 처리합니다.
- 벌레 행진 · `wormMarch`, 얼음 미끄럼 · `iceSlide`, 마법소녀 · `magicalGirl`, 차원 방패 · `dimShield`, 말벌 둥지 · `hornetNest`, 트로이 목마 · `trojanHorse`, 보물 지도 · `treasureMap`: 지금은 구역으로 처리합니다.
- 볼링공 · `bowlingBall`: `40-giant-boulder.png`를 플레이어 몸체의 원형 접촉 반경에 맞춰 사용합니다.
- 자판기 · `vendingMachine`: 상자 구슬(32번)을 사용합니다.
- 치명타 대박 · `critJackpot`: 기존 치명타 폭발을 사용합니다.
- 주사위 검 · `diceSword`: 기존 검 그림을 사용합니다.
- 지연 도장 · `delayStamp`: 별도 그림이 없습니다.
- 부채꼴 펼치기 · `fanSpread`: 기존 일반 검 그림을 사용합니다.
- 오라 낚싯줄 · `auraFishingLine`: 선형 구역으로 처리합니다.
- 일격 결투 · `oneShotDuel`: 기존 보호막 적중 효과를 사용합니다.
- 보스 러시 · `bossRush`: 지금은 별도 그림이 없습니다.
- 무지개 프리즘 검 · `rainbowPrismBlade`: 무지개 색조를 입힙니다(각도에 따른 색조는 스프라이트가 아니라 코드 작업).
- 포탑 검 합체 · `turretSwordMerge`: 일반 검 그림을 사용합니다.
- 삼위일체 검 · `trinityBlades`, 광속 베기 · `lightspeedSlash`, 역회전 궤도 · `reverseOrbit`, 음속 검 · `sonicSword`, 검 공명 · `bladeResonance`: 원형 구역으로 처리합니다.
- 별자리 연결 · `constellationLink`, 무한 찌르기 · `infiniteThrust`, 회전 부메랑 · `spinBoomerang`: 선형 구역으로 처리합니다.
- 자살 위성 · `suicideSatellite`: 비행 원을 사용합니다.
- 미끼 역풍 · `decoyBackfire`: 번개 선을 사용합니다.
- 쳐내기 도발 · `parryTaunt`: 끌어당김 구역으로 처리합니다.
- 전설의 검 · `legendarySword`: 더 긴 일반 검 그림을 사용합니다.
- 사격 반역 · `shotTreason`: 플레이어 투사체를 사용합니다.

## 테마 정예·보스 부위 스프라이트 (66~79)

16px 임시 도형을 쓰는 테마 정예 13종과 용광로 대포 2페이즈 포탑 부위 1종의 전용 몸체를 등록했고, 생성 원본을 받았습니다.

| ID | 대상 · `type` | 유형 | 셀 · 프레임 | 비고 |
| --- | --- | --- | --- | --- |
| `66-elite-sabre-sentinel` | 사브르 파수꾼 · `sabreSentinel` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 검성 테마, 쌍곡도 연속 참격 |
| `67-elite-slag-warden` | 슬래그 감시자 · `slagWarden` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 용광로 테마, 슬래그 중갑 포수 |
| `68-elite-vent-keeper` | 증기 수호자 · `ventKeeper` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 용광로 테마, 전방 증기 분사구 |
| `69-elite-root-binder` | 뿌리 구속자 · `rootBinder` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 뿌리 왕관 테마, 세 줄 뿌리 칼날 |
| `70-elite-spore-shepherd` | 포자 목자 · `sporeShepherd` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 뿌리 왕관 테마, 독 포자 낙하 |
| `71-elite-gate-marshal` | 성문 원수 · `gateMarshal` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 수문장 테마, 대형 성문 방패와 철퇴 |
| `72-elite-echo-drummer` | 메아리 북지기 · `echoDrummer` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 악단장 테마, 공명 북과 북채 |
| `73-elite-gale-hunter` | 질풍 사냥꾼 · `galeHunter` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 폭풍 가오리 테마, 날개 망토 활공 |
| `74-elite-wind-caller` | 바람 부름꾼 · `windCaller` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 폭풍 가오리 테마, 깃칼 3연사 |
| `75-elite-mortar-hermit` | 박격포 소라 · `mortarHermit` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 이동성채 테마, 소라껍데기 박격포 |
| `76-elite-rubble-guard` | 잔해 수호자 · `rubbleGuard` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 이동성채 테마, 석재 골렘 갑주 |
| `77-elite-rail-ravager` | 철로 약탈자 · `railRavager` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 지네왕 테마, 철로 바퀴 돌격수 |
| `78-elite-plate-striker` | 강판 타격자 · `plateStriker` | 몸체 | 48×64 · 정적 | 프로토타입 참고: 지네왕 테마, 양손 철판 방패 망치 |
| `79-forge-turret` | 용광로 화염 포탑 · `forgeTurret` | 몸체 | 36×48 · 정적 | 프로토타입 참고: 용광로 대포 후반 소환 고정 포탑 |

## 증강 전투 이펙트 추가 등록 (80~84)

현재 `skillZoneFx.js`에서 도형으로만 그리던 증강 효과를 전용 픽셀 아트로 보강하기 위해 등록했고, 현재 생성 원본을 받았습니다.

| ID | 증강 · `skill` | 유형 | 셀 · 프레임 | 비고 |
| --- | --- | --- | --- | --- |
| `80-clock-saw` | 기계식 검 · `clockSaw` | 이펙트 | 64×64 · 정적 | 황동·청백색 시계 톱니와 두 시곗바늘, 회전은 코드 |
| `81-dimensional-portal` | 차원문 · `portal` | 이펙트 | 64×64 · 4프레임 반복 (256×64) | 바깥 테두리 없는 청록·보라 차원 소용돌이 |
| `82-treasure-map-mark` | 해적의 보물지도 · `treasureMap` | 이펙트 | 48×48 · 4프레임 반복 (192×48) | 점선 테두리 없는 붉은·황금 X 표식과 반짝임 |
| `83-wisp-escort` | 도깨비불 호위 · `wispEscort` | 이펙트 | 32×32 · 4프레임 반복 (128×32) | 공중에 떠서 일렁이는 백청색 도깨비불 |
| `84-magical-girl-star` | 마법소녀 변신 · `magicalGirl` | 이펙트 | 64×64 · 4프레임 1회 (256×64) | 분홍·금색·흰색 오각 별빛 폭발과 별 조각 |

## 미제작 증강·적 공격 소재 (85~104, 112~114)

최신 증강 작업의 제작 목록과 현재 전투 코드를 대조해 전용 소재 22종을 Web UI에 등록했습니다. 각 항목에서 규격, PNG 레퍼런스와 TXT 프롬프트를 확인할 수 있습니다. 90번 그림자 분신검은 기존 `sabre.png`를 남색으로 재색칠하고 투명도를 조절해 같은 검의 실루엣을 유지합니다. 검성의 내려찍기는 기존 수문장 파열과 검기 조각을 재색칠해 표현할 수 있습니다.

| ID | 소재 | 셀 크기 | 셀 수·재생 방식 |
| --- | --- | --- | --- |
| `85-shuriken-blade` | 수리검 화신 · 네 갈래 수리검 | 32×32 | 1 · 정적 단일 |
| `86-nunchuck-blade` | 쌍절곤 회전 · 사슬 관절 검 | 16×40 | 1 · 정적 단일 |
| `87-holy-light-sword` | 십자가 성검 · 빛의 검 | 18×50 | 1 · 정적 단일 |
| `88-glass-shatter` | 유리 검 · 유리 파편 폭발 | 64×64 | 6 · 1회 재생 애니메이션 |
| `89-coin-burst` | 피해량 저금통 · 금화 폭발 | 64×64 | 6 · 1회 재생 애니메이션 |
| `91-rear-guard-wing` | 후방 방어 날개 · 깃털 칼날 | 16×40 | 1 · 정적 단일 |
| `92-shield-satellite` | 방패 위성 · 칼날 방패 | 24×24 | 1 · 정적 단일 |
| `93-moon-blade-crescent` | 달의 검 · 보름달 검풍 | 48×48 | 6 · 반복 애니메이션 |
| `94-magnet-mark` | 자성 검 · 자성 원점 표식 | 16×16 | 4 · 반복 애니메이션 |
| `95-defused-mine` | 지뢰 해체반 · 돌격하는 지뢰 | 24×24 | 4 · 반복 애니메이션 |
| `96-elemental-reaction` | 원소 반응 · 폭발 3종과 초전도 착탄 | 64×64 | 24 · 1회 재생 애니메이션 · 6열×4행 |
| `97-stagger-mark` | 보스 무력화·방패 뚫기 · 금 간 방패 표식 | 20×20 | 4 · 1회 재생 애니메이션 |
| `98-explosive-barrel` | 자폭 배럴 · 폭약통 | 24×32 | 1 · 정적 단일 |
| `99-invuln-bell` | 무적의 종 · 황동 종 | 28×32 | 5 · 1회 재생 애니메이션 |
| `100-jump-pad` | 점프대·거대화 패드 · 발판 | 40×40 | 8 · 반복 애니메이션 · 4열×2행 |
| `101-solar-pillar` | 화염술사 · 태양 불기둥 | 48×80 | 6 · 1회 재생 애니메이션 · 3열×2행 |
| `102-summoner-command-mark` | 소환사 · 지휘 표식 | 16×16 | 1 · 정적 단일 |
| `103-magical-girl-heart` | 마법소녀 변신 · 하트 투사체 | 24×24 | 1 · 정적 단일 |
| `104-forge-slag-projectile` | 용광로 대포·고철 포수·슬래그 감시자 · 슬래그 투사체 | 24×24 | 1 · 정적 단일 |
| `112-vent-keeper-steam` | 증기 수호자 · 압축 증기 분사 | 64×40 | 6 · 반복 애니메이션 · 3열×2행 |
| `113-spore-shepherd-spore-impact` | 포자 목자 · 독 포자 낙하 파열 | 48×48 | 4 · 1회 재생 애니메이션 · 2열×2행 |
| `114-rail-charge-sparks` | 철로 돌진 · 궤도 마찰 불꽃 | 48×24 | 4 · 반복 애니메이션 · 2열×2행 |

## 기존 정적 소재의 애니메이션 제작 (105~111, 115~119)

원래 PNG를 레퍼런스로 사용하고 날갯짓, 깃발 천, 덫 전개, 파열, 액체, 구슬 핵처럼 형태가 달라지는 프레임을 추가합니다. Web UI에서는 애니메이션마다 별도 항목으로 프롬프트와 레퍼런스를 제공합니다.

| ID | 소재 | 셀 크기 | 셀 수·재생 방식 |
| --- | --- | --- | --- |
| `105-phoenix-flight-animation` | 불사조 검무 · 날갯짓 | 48×56 | 4 · 반복 애니메이션 · 2열×2행 |
| `106-war-banner-wave-animation` | 전투 깃발 · 천 펄럭임 | 48×56 | 4 · 반복 애니메이션 · 2열×2행 |
| `107-seed-trap-open-animation` | 가시 씨앗꾼 · 가시 덫 전개 | 56×56 | 4 · 1회 재생 애니메이션 · 2열×2행 |
| `108-forge-slam-animation` | 용광로 대포 · 모루 강타 파열 | 64×64 | 6 · 1회 재생 애니메이션 · 3열×2행 |
| `109-centipede-burrow-strike-animation` | 철갑 지네왕 · 마디 연쇄 타격 파열 | 64×48 | 4 · 1회 재생 애니메이션 · 2열×2행 |
| `110-alchemist-potion-splash-animation` | 궤도 연금술사 · 물약 액체 파편 | 56×48 | 4 · 반복 애니메이션 · 2열×2행 |
| `111-guardian-orb-core-animation` | 수호 구슬 · 핵 맥동 | 24×24 | 4 · 반복 애니메이션 · 2열×2행 |
| `115-forge-flame-line-animation` | 용광로 대포·풀무 대장장이 · 지면 화염선 | 64×16 | 4 · 반복 애니메이션 · 2열×2행 |
| `116-wind-wisp-animation` | 폭풍 가오리·바람 부름꾼 · 바람 줄기 | 56×24 | 4 · 반복 애니메이션 · 2열×2행 |
| `117-root-strand-rise-animation` | 뿌리 왕관·뿌리 구속자·묘목 · 뿌리선 전개 | 64×16 | 4 · 1회 재생 애니메이션 · 2열×2행 |
| `118-root-bog-ripple-animation` | 뿌리 왕관·늪지 뿌리괴 · 늪 가장자리 | 64×64 | 4 · 반복 애니메이션 · 2열×2행 |
| `119-deflect-impact-animation` | 받아치기·반격 발도 · 튕김 접촉 | 32×32 | 4 · 1회 재생 애니메이션 · 2열×2행 |

### 새 적과 증강에 사용하는 공용 소재

| 대상 | 사용할 소재 |
| --- | --- |
| 종루 검무사와 사브르 파수꾼 | 캐릭터별 전용 검 소재를 사용합니다. 종루 검무사 회전 검무의 동작 원본은 65번에 있습니다. |
| 고철 포수·슬래그 감시자와 용광로 대포 | 104번 슬래그를 공유합니다. 풀무 대장장이와 용광로 화염 포탑의 불똥은 기존 `spark.png`를 사용합니다. |
| 가시덩굴 정원사·덩굴 묘목·늪지 뿌리괴·뿌리 구속자 | 뿌리 파열은 기존 `root-burst-animation.png`, 뿌리선과 늪은 117·118번을 공유합니다. |
| 성문 원수·강판 타격자 | 수문장 균열과 중심 파열 07·08번을 각각의 충격 지점에 씁니다. |
| 메아리 북지기 | `resonance-ripple-animation.png`의 파편을 사용합니다. 두 타격의 시간차는 코드가 표시합니다. |
| 질풍 사냥꾼·바람 부름꾼 | 활공과 밀치기는 116번, 깃칼은 기존 `feather.png`를 사용합니다. |
| 박격포 소라·잔해 수호자 | 박격포는 공용 폭발 05번, 잔해 지대는 `debris.png`와 `shard.png`를 사용합니다. |
| 증강 배치 19~22 | 그림자 분신검과 크기·색 변형은 기존 검을 씁니다. 나선 드릴의 회전 궤적, 전류 연결, 배치된 구역의 범위는 코드로 표시합니다. 전설의 검에는 87번 성검을 재사용할 수 있습니다. |
| 증강 배치 23~25 | 추가·부메랑 검은 기존 검, 포탑 지원 사격은 기존 초승달 검기, 내려찍기 변형은 07·08번, 운석 내려찍기는 31번, 바늘 폭우는 전용 304번을 사용합니다. 십자 검흔·발도·유도 바늘·톱날은 기존 검선·바늘·톱날을 공유하고, 실 꿰기의 연결선은 대상의 위치를 따라 코드로 그립니다. |
| 증강 배치 30~31 | 새 이미지 없이 재사용합니다. 미니 포탑은 197번 받침과 `sword-turret.png`, 미니 부메랑·원심 투척·무한의 검제는 `sabre.png`, 톱날의 시대는 01번, 태풍의 중심은 123번 소용돌이와 116번 바람, 발도·십자·되감기·산을 쪼개는 자·섬광 일섬의 검선은 `crescent.png`와 14번·13번, 수호령은 20·111번 구슬과 99번 종, 대지 꽂기는 31번 마지막 프레임, 천 개의 창·되찌르기는 `lancer-spear.png`, 바람길은 116번, 급제동은 05번 청백색 재색칠, 말뚝 박기는 `stake.png`를 씁니다. 태풍의 중심이 토네이도로 읽히지 않거나 섬광 일섬이 초승달로 어색하면 그때 302번 이후 번호로 새로 등록합니다. |
| 증강 배치 32 | 새 이미지는 대전 표식 302번과 우산 캐노피 303번만 등록합니다. 회오리 꼬리는 123번 소용돌이와 116번 바람, 돌아오는 불꽃은 105번 불사조 비행, 넘치는 잔은 05번 진홍 재색칠, 대전의 연결선은 코드와 끝점 06번, 거인의 발걸음은 07·08번, 꿰뚫는 처형은 코드 선과 14번, 깃발 들고 달리기는 106번과 `banner-flag.png`, 성역 울타리는 코드 룬을 씁니다. |

### 적 전용 검

캐릭터 외형을 바탕으로 직접 그린 투명 PNG를 회전 검, 검기, 베기, 찌르기에 적용합니다. 종루의 검성 몸체에 그려져 있던 검은 손 부분을 복원해 분리했습니다. 몸체 애니메이션 재제작 306번도 같은 몸체를 기준으로 합니다.

| Web UI | 적용 대상 | 검 디자인 |
| --- | --- | --- |
| [307 종루의 검성](http://127.0.0.1:3003/#307-swordsaint-sword) | swordsaint | 곧은 검은 칼등, 한쪽의 어두운 금색 절삭면, 종 모양 가드 |
| [308 회전 검사](http://127.0.0.1:3003/#308-spinner-sword) | spinner | 뿔 장식과 녹슨 구리색의 짧고 넓은 검 |
| [309 거울 결투가](http://127.0.0.1:3003/#309-duelist-sword) | duelist | 버건디 홈과 휜 가드가 있는 가는 아이보리 검 |
| [310 종루 검무사](http://127.0.0.1:3003/#310-bladedancer-sword) | bladedancer | 은빛 곡선 날과 보라색 홈의 가벼운 검 |
| [311 사브르 파수꾼](http://127.0.0.1:3003/#311-sabre-sentinel-sword) | sabreSentinel | 남색 손잡이와 금빛 곡선 날의 사브르 |
| [312 시계탑 대심판관](http://127.0.0.1:3003/#312-clock-judge-sword) | clockJudge | 거의 검은 분침형 칼날과 황동 문자판 가드 |

### 종루의 검성 공격 이펙트 (315~320)

실제 검성 AI의 공격을 도감과 같은 렌더러로 그려 예고, 타격, 후속 장면을 각 레퍼런스에 담았습니다. 체력이 절반 이하일 때 양방향으로 나가는 검기와 충격파도 포함합니다. 생성 원본에는 효과만 담고, 예고선과 공격 범위, 전용 검은 게임에서 표현합니다.

| Web UI | 생성 소재 | 셀과 재생 |
| --- | --- | --- |
| [315 역회전 베기](http://127.0.0.1:3003/#315-swordsaint-reverse-slash) | 원형 예고 직후 검 한 자루의 열린 쓸기 궤적 | 80×80 · 6장 · 300ms |
| [316 거대 검 찌르기](http://127.0.0.1:3003/#316-swordsaint-giant-thrust) | 검이 앞으로 뻗었다 돌아올 때의 직선 섬광 | 96×24 · 6장 · 230ms |
| [317 5갈래 검기](http://127.0.0.1:3003/#317-swordsaint-wave-trail) | 각 검기 뒤에 붙고 중앙 검 복귀에도 쓸 비행 잔광 | 40×24 · 4장 · 320ms 반복 |
| [318 부채꼴 내려찍기](http://127.0.0.1:3003/#318-swordsaint-slam-impact) | 도약 뒤 땅에 닿는 부채꼴 파열 | 80×72 · 6장 · 180ms |
| [319 내려찍기 충격파](http://127.0.0.1:3003/#319-swordsaint-slam-shockwave) | 바깥으로 전진하는 파동 띠에 반복 배치할 앞마루 한 조각 | 48×24 · 6장 · 500ms |
| [320 돌진 베기](http://127.0.0.1:3003/#320-swordsaint-dash-slash) | 돌진 중 전용 검이 남기는 사선 절삭광과 짧은 잔상 | 96×48 · 6장 · 360ms |

### 나머지 보스 7종 이펙트 (332~353)

검성에 이어 다른 보스 7종의 공격 효과와 음표 투사체 22개를 가공하고 게임에 연결했습니다. Web UI에서 **보스 이펙트** 또는 보스 이름으로 검색하면 레퍼런스 PNG, 프레임별 TXT, 가공 PNG와 GIF를 확인할 수 있습니다. 효과는 실제 타격과 전환 시점에 재생되며 공격 시점과 판정은 게임에서 정합니다.

| 보스 | 새로 제작할 소재 | 재사용할 기존 소재 |
| --- | --- | --- |
| 용광로 대포 | [332 과열 증기 배출](http://127.0.0.1:3003/#332-forge-steam-vent), [333 되친 고철 탄 착탄](http://127.0.0.1:3003/#333-forge-slag-rebound-impact), [334 냉각기 잔류 배기](http://127.0.0.1:3003/#334-forge-cooling-exhaust) | 104 고철 탄, 108 모루 파열, 115 지면 화염선과 기존 불똥 |
| 뿌리 왕관 | [335 조준 뿌리 길 파열](http://127.0.0.1:3003/#335-rootcrown-path-burst), [336 뿌리 매듭 재생](http://127.0.0.1:3003/#336-rootcrown-knot-regrowth), [337 거머리 알 부화](http://127.0.0.1:3003/#337-rootcrown-egg-hatch) | 107 씨앗 덫, 117 뿌리선, 118 늪, 204~206 파동·충격파·포자 폭발 |
| 쌍둥이 수문장 | [338 쌍둥이 공명파](http://127.0.0.1:3003/#338-gatekeeper-twin-resonance), [339 방패 돌진 선두](http://127.0.0.1:3003/#339-gatekeeper-shield-rush-front), [340 균열 핵 부활](http://127.0.0.1:3003/#340-gatekeeper-rift-revival) | 07 내려찍기, 08 십자 균열, 10 감옥 말뚝 사이의 사슬 |
| 잔향 악단장 | [341 메아리 북 타격](http://127.0.0.1:3003/#341-maestro-echo-drum-impact), [342 쉼표 행진 박자 띠](http://127.0.0.1:3003/#342-maestro-rest-march-beat), [343 막간 환영 출현 파동](http://127.0.0.1:3003/#343-maestro-intermission-pulse), [353 막간 환영 음표탄](http://127.0.0.1:3003/#353-maestro-music-note) | 공명종 몸체와 확장하는 공명 고리 |
| 폭풍 가오리 | [344 폭풍 기류의 흡입과 밀침](http://127.0.0.1:3003/#344-stormray-wind-current), [345 활공 날개 끝과 잔류 칼바람](http://127.0.0.1:3003/#345-stormray-glide-shear), [346 도약 낙하 착지](http://127.0.0.1:3003/#346-stormray-dive-impact) | 7갈래 유도 깃칼 투사체 |
| 이동성채 소라게 | [347 직선 대포 발사 화염](http://127.0.0.1:3003/#347-crab-cannon-muzzle), [348 잔해를 밀어내는 내려찍기](http://127.0.0.1:3003/#348-crab-debris-slam), [349 갑각 봉합의 틈새](http://127.0.0.1:3003/#349-crab-shell-suture) | 05 포격 폭발, 직선 포탄, 엄폐용 잔해, 서리 장판 표현 |
| 철갑 지네왕 | [350 강판 교차 내려치기](http://127.0.0.1:3003/#350-centipede-cross-plate-impact), [351 유리 산탄의 발사 섬광](http://127.0.0.1:3003/#351-centipede-glass-volley-flash), [352 철로 질주 급정지](http://127.0.0.1:3003/#352-centipede-rail-brake) | 109 옆다리 타격 소재, 114 질주 마찰 불꽃, 비행 중인 유리 산탄 |

## 보스 테마 맵 (354~377)

보스 8종의 일반 필드 타일, 전장 평면도, 전장 바닥 타일 24개를 가공했습니다. 현재 위협도 구간의 보스 테마에 따라 일반 필드가 바뀌고, 보스 조우에서는 해당 전장 바닥을 공유 경계 안에 그립니다. 평면도 8종은 장식과 포인트 타일 배치에 참고했습니다. Web UI에서 **보스 테마 맵**으로 검색할 수 있습니다.

| 보스 | 재질과 전장 경계 | 일반 필드 타일 | 전장 외곽 평면도 | 전장 바닥 타일 |
| --- | --- | --- | --- | --- |
| 종루의 검성 | 회흑색 포석과 청동 종 음각. 원형 | [354](http://127.0.0.1:3003/#354-swordsaint-field-tiles) | [355](http://127.0.0.1:3003/#355-swordsaint-arena-layout) | [356](http://127.0.0.1:3003/#356-swordsaint-arena-tiles) |
| 용광로 대포 | 그을린 주물판과 무쇠 격자. 정팔각형 | [357](http://127.0.0.1:3003/#357-forge-field-tiles) | [358](http://127.0.0.1:3003/#358-forge-arena-layout) | [359](http://127.0.0.1:3003/#359-forge-arena-tiles) |
| 뿌리 왕관 | 부엽토와 묵은 뿌리. 3엽 | [360](http://127.0.0.1:3003/#360-rootcrown-field-tiles) | [361](http://127.0.0.1:3003/#361-rootcrown-arena-layout) | [362](http://127.0.0.1:3003/#362-rootcrown-arena-tiles) |
| 쌍둥이 수문장 | 청회색 석판과 자주색 융단. 둥근 직사각형 | [363](http://127.0.0.1:3003/#363-gatekeeper-field-tiles) | [364](http://127.0.0.1:3003/#364-gatekeeper-arena-layout) | [365](http://127.0.0.1:3003/#365-gatekeeper-arena-tiles) |
| 잔향 악단장 | 호두나무 마루와 황동 음각. 타원 | [366](http://127.0.0.1:3003/#366-maestro-field-tiles) | [367](http://127.0.0.1:3003/#367-maestro-arena-layout) | [368](http://127.0.0.1:3003/#368-maestro-arena-tiles) |
| 폭풍 가오리 | 푸른 제단 석판과 마모된 경계. 4엽 | [369](http://127.0.0.1:3003/#369-stormray-field-tiles) | [370](http://127.0.0.1:3003/#370-stormray-arena-layout) | [371](http://127.0.0.1:3003/#371-stormray-arena-tiles) |
| 이동성채 소라게 | 젖은 암초와 소금기. 육각 방패형 | [372](http://127.0.0.1:3003/#372-crab-field-tiles) | [373](http://127.0.0.1:3003/#373-crab-arena-layout) | [374](http://127.0.0.1:3003/#374-crab-arena-tiles) |
| 철갑 지네왕 | 자줏빛 점막과 녹슨 철로. 조우마다 달라지는 물결형 | [375](http://127.0.0.1:3003/#375-centipede-field-tiles) | [376](http://127.0.0.1:3003/#376-centipede-arena-layout) | [377](http://127.0.0.1:3003/#377-centipede-arena-tiles) |

- **일반 필드 타일**은 128×128px 반복 바닥 4종을 2×2로 구성합니다. 기존 `floor.png`를 픽셀 밀도 참고로 사용하고 공용 바닥 렌더러의 배치 방식을 재사용합니다.
- **보스 전장 외곽 평면도**는 256×256px 정적 캔버스 한 장으로 경계의 비율과 장식 레이어를 제안합니다. 바깥은 투명합니다. 레퍼런스에는 현행 장애물 자리를 표시하며 게임의 경계, 장애물, 미니맵은 공유 좌표를 따릅니다. 지네왕 평면도는 가변 경계의 예시 한 가지입니다.
- **보스 전장 바닥 타일**은 64×64px 기본 3종과 같은 가장자리 규격의 포인트 3종을 3×2로 구성합니다. 타일 모두 불투명하며 맞닿는 변에서 질감과 명암이 이어져야 합니다. 현행 전장 경계 클리핑과 장애물 그림을 재사용합니다.

바닥은 공격 점선과 장판이 잘 보이도록 낮은 명암으로 유지합니다. 가공할 때에는 타일 여백을 잘라내지 않고 고정 셀로 분할해 반복 연결을 확인합니다. 전장 평면도는 실제 장식과 타일 배치의 기준입니다. 현재 전장 규격과 장애물은 [보스별 아레나](BOSS_BALANCE_OVERVIEW.md#4-보스별-아레나)에 기록되어 있습니다.

## 원본 수령 후 픽셀 재제작 (120~134)

받은 원본을 목표 격자로 줄인 미리보기에서 형태가 흐려지는 15종을 골랐습니다. Web UI에서 **픽셀 재제작**으로 검색하면 해당 요청을 볼 수 있습니다. 각 항목의 레퍼런스에는 다시 그릴 원본과 기존 게임의 픽셀 스타일을 함께 넣었습니다. 원본과 새로 받을 PNG는 각각의 ID로 보관합니다.

| 재제작 ID | 기존 원본 ID | 작은 크기에서의 문제 |
| --- | --- | --- |
| `120-elite-bladedancer-pixel-redraw` | `23-elite-bladedancer` | 가느다란 곡도, 은발, 치맛단이 축소하면서 끊기고 몸체가 배경에 묻힙니다. |
| `121-elite-scrapper-pixel-redraw` | `25-elite-scrapper` | 고글, 파이프, 갑옷 판의 작은 반사광이 48px 폭에서 얼룩처럼 합쳐집니다. |
| `122-elite-gardener-pixel-redraw` | `26-elite-gardener` | 얽힌 덩굴과 장식이 여러 색의 가는 선으로 겹쳐, 모자와 낫의 경계가 흐려집니다. |
| `123-blade-tempest-swirl-pixel-redraw` | `35-blade-tempest-swirl` | 부드러운 청백 광무리와 가늘게 번지는 검풍 끝이 외곽을 흐리게 만듭니다. |
| `124-ignite-fusion-blast-pixel-redraw` | `38-ignite-fusion-blast` | 불꽃의 연속 그라디언트와 가는 빛줄기가 뭉치고, 큰 폭발 프레임의 파편이 이웃 칸에 걸칩니다. |
| `125-infighting-mark-pixel-redraw` | `39-infighting-mark` | 16px에서 붉은 곡선과 검날·손잡이 반사가 겹쳐 교차한 검을 알아보기 어렵습니다. |
| `126-space-rift-slash-pixel-redraw` | `43-space-rift-slash` | 발광 중심이 머리카락처럼 얇고 주변이 흐려서, 이진 알파로 줄이면 일부 프레임이 어두운 점 몇 개만 남습니다. |
| `127-ghost-fleet-pixel-redraw` | `51-ghost-fleet` | 반투명 청록 돛과 선체 외곽의 무른 빛띠가 뒤섞여, 작은 크기에서 배의 윤곽이 흐려집니다. |
| `128-elite-bladedancer-anim-pixel-redraw` | `65-elite-bladedancer-anim` | 가는 칼날과 은발·치마의 테두리가 자세마다 다르게 끊겨, 회전 중 밝은 점이 튑니다. |
| `129-elite-sabre-sentinel-pixel-redraw` | `66-elite-sabre-sentinel` | 갑옷 장식과 치맛단에 고운 점이 많아 두 곡도와 몸통의 윤곽이 서로 섞입니다. |
| `130-synergy-dominator-pixel-redraw` | `66-synergy-dominator` | 24px에서 쇠사슬의 고리, 보라색 소용돌이, 중앙 핵이 같은 밝기의 작은 점으로 뭉칩니다. |
| `131-elite-root-binder-pixel-redraw` | `69-elite-root-binder` | 잔가지와 가는 뿌리가 축소 후 서로 끊기거나 겹쳐 몸통과 손의 경계가 사라집니다. |
| `132-elite-wind-caller-pixel-redraw` | `74-elite-wind-caller` | 밝은 새깃과 작고 촘촘한 무늬가 한 색으로 뭉쳐 손의 깃칼과 몸이 분리되지 않습니다. |
| `133-elite-rubble-guard-pixel-redraw` | `76-elite-rubble-guard` | 바위마다 잔금과 여러 반사광이 겹쳐, 작은 크기에서 양팔과 몸체가 같은 자갈 더미처럼 보입니다. |
| `134-elite-rail-ravager-pixel-redraw` | `77-elite-rail-ravager` | 리벳과 판금 반짝임이 고르게 깔려 있어 축소하면 돌진 방향과 앞부분의 장갑이 구별되지 않습니다. |

## 기존 일러스트 애니메이션 (135~202)

기존 적·보스·부위·오브젝트와 받은 스프라이트에서 형태가 실제로 변하는 동작을 68종 등록했습니다. 모두 3프레임 가로 시트입니다. 스타일 참고판과 움직일 원본 PNG를 각각 첨부합니다. 추적자는 날개가 올라감 → 수평 → 내려감 순서로 그리고, 반복 재생은 가운데 자세를 다시 거쳐 첫 프레임으로 잇습니다.

이미 등록한 정적 이펙트 애니메이션 12종에도 원본을 두 번째 첨부로 연결했습니다. 플레이어 기사 동작, 종루 검무사 회전, 움직임이 있는 증강 원본 및 기존 불숨·뿌리 파동·공명파 시트를 활용합니다. UI 아이콘·경험치 보석의 등급 표시와 바닥 타일은 작은 크기에서의 구별을 위해 정적으로 유지합니다. 검·쇠바퀴·포탄처럼 형태가 고정된 소재의 이동과 회전은 게임 코드가 처리합니다.

### 적·보스·부위 49종

종루 검성 `170`은 재제작 항목 `306`으로 이어집니다. 나머지 48종은 게임과 도감에 연결했습니다.

| ID | 동작 | 셀 크기 | 재생 |
| --- | --- | --- | --- |
| `135-stalker-sprite-animation` | 추적자 · 날갯짓 | 72×68 | 반복 |
| `136-spinner-sprite-animation` | 회전 검사 · 발걸음 | 40×48 | 반복 |
| `137-charger-sprite-animation` | 돌격수 · 돌진 자세 | 52×68 | 반복 |
| `138-bomber-sprite-animation` | 자폭병 · 도화선 불꽃 | 52×52 | 반복 |
| `139-spitter-sprite-animation` | 사격수 · 입 압축 | 52×52 | 1회 |
| `140-splitter-sprite-animation` | 분열체 · 분열선 움직임 | 40×40 | 반복 |
| `141-mite-sprite-animation` | 진드기 · 눈과 가장자리 움직임 | 40×40 | 반복 |
| `142-shellback-sprite-animation` | 방패 등딱지 · 등딱지 아래 교차 발걸음 | 52×52 | 반복 |
| `143-lancer-sprite-animation` | 장창 파수꾼 · 파수 걸음 | 24×72 | 반복 |
| `144-sickler-sprite-animation` | 회수칼 투척수 · 깡충 발걸음 | 48×56 | 반복 |
| `145-flea-sprite-animation` | 도약 벼룩 · 도약 뒷다리 | 60×72 | 1회 |
| `146-shroom-sprite-animation` | 균열 버섯 · 갓 펼침 | 56×56 | 반복 |
| `147-lantern-sprite-animation` | 등불 해파리 · 아래 촉수 물결 | 44×56 | 반복 |
| `148-leech-sprite-animation` | 궤도 거머리 · 꼬리 풀림 | 32×56 | 반복 |
| `149-bell-sprite-animation` | 박자 종지기 · 종추 흔들림 | 44×56 | 반복 |
| `150-banner-sprite-animation` | 깃발 운반꾼 · 깃발 운반 걸음 | 52×72 | 반복 |
| `151-mender-sprite-animation` | 봉합 수도사 · 소매와 봉합 손동작 | 40×56 | 반복 |
| `152-brood-sprite-animation` | 알집 운반충 · 복부와 다리 보행 | 36×56 | 반복 |
| `153-magnet-sprite-animation` | 자석 골렘 · 자석팔 조임 | 56×36 | 반복 |
| `154-seeder-sprite-animation` | 가시 씨앗꾼 · 씨앗 줄기 흔들림 | 56×52 | 반복 |
| `155-roller-sprite-animation` | 고철 굴림꾼 · 굽혔다 펴는 추진다리 | 36×56 | 반복 |
| `156-shotbug-sprite-animation` | 유리 산탄충 · 등판 열림 | 40×52 | 1회 |
| `157-hound-sprite-animation` | 발자국 사냥개 · 네 발 주행 | 28×72 | 반복 |
| `158-skeleton-sprite-animation` | 재조립 해골 · 어깨와 다리 보행 | 52×48 | 반복 |
| `159-salamander-sprite-animation` | 화로 도롱뇽 · 꼬리 물결 | 32×56 | 반복 |
| `160-sculptor-sprite-animation` | 진흙 조각가 · 삽 뜨고 내리는 동작 | 56×52 | 1회 |
| `161-herald-sprite-animation` | 봉화 전령 · 나팔 불기 | 48×56 | 1회 |
| `162-balloon-sprite-animation` | 풍선 등짐꾼 · 등짐꾼 공중 발짓 | 40×56 | 반복 |
| `163-snail-sprite-animation` | 서리 달팽이 · 더듬이와 배발 물결 | 32×56 | 반복 |
| `164-masker-sprite-animation` | 가면 미끼꾼 · 가면 아래 조용한 발걸음 | 40×56 | 반복 |
| `165-warden-sprite-animation` | 사슬 간수 · 간수의 걸음과 사슬 여유 | 56×64 | 반복 |
| `166-duelist-sprite-animation` | 거울 결투가 · 결투가의 발놀림 | 48×64 | 반복 |
| `167-alchemist-sprite-animation` | 궤도 연금술사 · 손과 소맷자락 흔들림 | 60×64 | 반복 |
| `168-gatekeeper-sprite-animation` | 쌍둥이 수문장 A · 수문장 A 보행 | 60×64 | 반복 |
| `169-gatekeeper-b-sprite-animation` | 쌍둥이 수문장 B · 수문장 B 보행 | 60×64 | 반복 |
| `170-swordsaint-sprite-animation` | 종루의 검성 · 검성의 옷자락과 자세 (`306-swordsaint-sprite-animation-redraw`로 대체) | 104×72 | 반복 |
| `306-swordsaint-sprite-animation-redraw` | 종루의 검성 · 검성의 옷자락과 자세 (재제작 · 가슴팍 배색 고정) | 104×72 | 반복 |
| `171-forge-sprite-animation` | 용광로 대포 · 보일러 피스톤 작동 | 76×104 | 반복 |
| `172-maestro-sprite-animation` | 잔향 악단장 · 지휘봉과 코트 자락 | 72×104 | 반복 |
| `173-rootcrown-sprite-animation` | 뿌리 왕관 · 가지관과 수피 움직임 | 96×104 | 반복 |
| `174-stormray-sprite-animation` | 폭풍 가오리 · 가오리 날갯짓 | 104×96 | 반복 |
| `175-crab-sprite-animation` | 이동성채 소라게 · 집게와 짧은 옆걸음 | 96×104 | 반복 |
| `176-centipede-sprite-animation` | 철갑 지네왕 · 머리 큰턱 여닫기 | 84×104 | 반복 |
| `177-banner-flag-sprite-animation` | 적이 떨어뜨린 깃발 · 적 깃발 천 펄럭임 | 52×72 | 반복 |
| `178-balloon-part-sprite-animation` | 등짐꾼 풍선 · 풍선 천의 팽창 | 28×44 | 반복 |
| `179-cannon-sprite-animation` | 이동성채 소라게 포신 · 포신 반동 | 32×44 | 1회 |
| `180-egg-sprite-animation` | 알집 운반충의 알 · 부화 직전 알 균열 | 36×44 | 1회 |
| `181-knot-sprite-animation` | 뿌리 매듭 · 뿌리 매듭 끝 펼침 | 44×40 | 반복 |
| `182-resobell-sprite-animation` | 잔향 악단장 공명종 · 황금 공명종 울림 | 36×44 | 반복 |
| `183-segment-sprite-animation` | 철갑 지네왕 마디 · 철갑 마디 다리 움직임 | 40×44 | 반복 |

### 정예·부위·소환물 애니메이션 13종

| ID | 동작 | 셀 크기 | 재생 |
| --- | --- | --- | --- |
| `184-elite-smith-sprite-animation` | 풀무 대장장이 · 풀무 개폐 | 56×64 | 반복 |
| `185-elite-bogroot-sprite-animation` | 늪지 뿌리괴 · 무거운 뿌리 보행 | 64×64 | 반복 |
| `186-elite-sapling-sprite-animation` | 덩굴 묘목 · 봉오리와 잎 흔들림 | 32×40 | 반복 |
| `187-elite-slag-warden-sprite-animation` | 슬래그 감시자 · 포 쪽 어깨 반동 | 48×64 | 1회 |
| `188-elite-vent-keeper-sprite-animation` | 증기 수호자 · 분사구 덮개 열림 | 48×64 | 1회 |
| `189-elite-spore-shepherd-sprite-animation` | 포자 목자 · 갓과 포자 지팡이 움직임 | 48×64 | 반복 |
| `190-elite-gate-marshal-sprite-animation` | 성문 원수 · 중갑 발걸음 | 48×64 | 반복 |
| `191-elite-echo-drummer-sprite-animation` | 메아리 북지기 · 북채 타격 | 48×64 | 1회 |
| `192-elite-gale-hunter-sprite-animation` | 질풍 사냥꾼 · 깃 망토 펼침 | 48×64 | 반복 |
| `193-elite-mortar-hermit-sprite-animation` | 박격포 소라 · 등껍질 포신 반동 | 48×64 | 1회 |
| `194-elite-plate-striker-sprite-animation` | 강판 타격자 · 철판 들어 올리기 | 48×64 | 반복 |
| `195-forge-turret-sprite-animation` | 용광로 화염 포탑 · 불똥 포신 움직임 | 36×48 | 1회 |
| `196-giant-cactus-sprite-animation` | 거대 선인장 · 꽃과 가시팔 움직임 | 48×48 | 반복 |

### 기존 효과·오브젝트 6종

| ID | 동작 | 셀 크기 | 재생 |
| --- | --- | --- | --- |
| `197-sword-turret-base-sprite-animation` | 검 포탑 · 동력핵과 축 회전감 | 80×76 | 반복 |
| `198-04-blood-seal-effect-sprite-animation` | 혈인 표식 · 문양 새김 | 36×36 | 1회 |
| `199-12-life-anchor-effect-sprite-animation` | 생명의 닻 · 고리와 갈고리 정착 | 36×52 | 1회 |
| `200-lantern-effect-sprite-animation` | 등불 해파리 탄 · 불씨 흔들림 | 28×40 | 반복 |
| `201-spark-effect-sprite-animation` | 용광로 불똥 · 불꽃 꼬리 갈라짐 | 24×40 | 반복 |
| `202-crescent-effect-sprite-animation` | 초승달 검기 · 날끝 전개 | 56×28 | 1회 |

## 적 감사 이펙트 (428~449)

[적 레드팀 감사](ENEMY_REDTEAM_AUDIT.md)에서 활성 공격이 그림 없는 도형이나 주황 원으로 그려지거나, 다른 적의 이펙트를 임시로 빌려 쓰는 항목이다. 레퍼런스는 Lab에서 실제 게임 AI와 렌더러로 캡처한 예고·발동 장면에 피해 범위와 시전자를 붙였다(`reference_pinned`). 임시 재사용 그림(`runtime.temporary`)은 전용 원본을 받으면 교체한다.

| 우선 | 항목 | 지금 |
| --- | --- | --- |
| A | 429 사슬 간수 말뚝 강타 · 431 재조립 해골 충격파 · 432 도약 벼룩 착지 · 433 자력 끌기(골렘·수문장 공용) · 434 자석 골렘 내려치기 · 435 등불 해파리 촉수 · 436 사냥개 물어뜯기 · 437 밸브 기사 방패 내려찍기 · 439 수문장 방패 돌진 · 440 소라게 폭격 착탄 | 모두 기존 이펙트를 임시로 연결했다: 429·434 `gatekeeperSlam`, 431 `rootShockwaveAnimation`, 432·437 `crabDebrisSlam`, 433 `windWisp` 강조, 435 `glassShatter`, 436·439 `gateShieldRush`, 440 `bombExplosion` |
| B | 428 균열 버섯 독덩이(투사체) · 430 태엽 시침병 칼자국 · 438 밸브 기사 증기 · 441 소라게 집게 돌진 · 442 가오리 활공 · 443 지네왕 철로 질주 · 444 선로 절지충 찍기 · 445 풍선 폭탄 · 446 유리선 · 447 진흙 웅덩이 · 448 강판 타격자 · 449 박격포 소라 | 428 `poisonBubble`, 430 `pendulumScar`, 438 `forgeSteamVent`, 441 `railChargeSparks`, 442·443 `windWisp` 강조, 444 `burrowStrikeAnimation`, 445·449 `bombExplosion`, 448 `crabDebrisSlam` 임시. 446·447(지속 장판)은 아직 기본 도형 |

임시 연결은 서버 위험 지대의 `fx` 키(`drawBossHazardEffect`)로 했으며 피해가 들어가는 동안만 그린다. 지네왕 강화 화염선은 `forgeFlame`을 임시로 쓴다(별도 항목 없음). 444는 Lab에서 레일 질주 뒤에만 나와(Lab 플레이어의 자동 검에 먼저 죽음) 장면을 캡처하지 못했다. 재설계 대상 정예(고철 포수·슬래그 감시자·사브르 파수꾼·증기 수호자·뿌리 구속자·성문 원수·메아리 북지기·질풍 사냥꾼·잔해 수호자)의 이펙트는 재설계 뒤 등록한다.

## 새 생성 없이 기존 이미지를 가공·재사용할 것

아래는 누락이 아니라 **기존 소재 활용 대상**입니다. 별도 신규 생성 TXT를 늘리지 않았습니다.

| 적용 대상 | 사용할 소재 / 처리 | 유지할 코드 |
| --- | --- | --- |
| 일반 타격 접점 | `effects/impact.png`. 튕김·받아치기에는 119번 접촉 애니메이션 사용 | 접촉 위치·회전·짧은 페이드 |
| 방패 파괴·검막 파괴 | `shieldFx.js`의 보호막 면 분해 연출 공유 | 보호막 크기·파괴 타이밍 |
| 바늘비·마지막 바늘·검우·포탑 회수 검 | `sabre.png` 축소·재색칠, 마지막 바늘만 붉은색 | 발사 순서·실제 검 각도·착탄 좌표 |
| 십자 검흔·발도·지평선 절단·연쇄 돌입·자력 도약의 검선 | `crescent.png`와 `impact.png`에서 짧은 검선 조각을 직접 편집 | 길이·각도·교차점·가변 궤적 |
| 초승달 검기·후퇴 검풍 | `effects/crescent.png`, `wind-wisp.png` | 부채꼴 판정과 이동하는 머리·꼬리 |
| 불사조 검무 | `effects/phoenix.png`를 105번 날갯짓의 기준으로 사용 | 선단 이동과 뒤쪽 궤적 |
| 동결 파동·서리 갑주·빙판 깨기·냉기 장판 | `effects/frost.png`를 눈송이·작은 얼음 조각으로 가공 | 파동 반경·삼각 파편의 배치·실제 얼음 상태 |
| 미끼 파괴·방벽 파편·깨지는 칼집·반짝이는 파편 | `effects/glass.png`, `shield-break.png`, `shard.png` 가공 | 파편의 비행경로와 반사 대상 |
| 전투 깃발 | `banner-flag.png`를 106번 청록색 깃발 애니메이션의 기준으로 사용 | 성역 범위와 버프 지속시간 |
| 투척 폭탄 본체 | `effects/cannonball.png`에 짧은 도화선/불씨 직접 추가 | 투척 포물선·크기 변화 |
| 풍선 파괴 | `glass.png`/`balloon-part.png`의 작은 분홍 파편 변형 | 짧은 파열·조각 이동 |
| 내려찍기·여진·지각 붕괴 | A07/A08의 석재 파편을 플레이어 청백색으로 가공 | 전체 충격 반경·지면 균열 위치 |
| 시체 폭발·치명 폭발·연쇄 폭발 | A05 공용 폭발을 재사용. 플레이어 효과는 청백색으로 재색칠 | 폭발 발생 순서·실제 범위 |
| 착지 충격·자력 도약 착지·이빨의 왕 폭발 | A05/A07의 중심 파열을 청백색으로 가공, A06 착탄 공유 | 충격파·가변 번개·도착 위치 |
| 포탑 중력장·중력 우물 종료 폭발 | A03 중심과 A05의 재색칠 파열 공유 | 흡입 범위·종료 시점 |
| 점화·재점화·들불·피의 연료·불타는 검벽·지면 잔불 | A09 부착 불꽃 공유, 기존 `spark.png` 불씨도 활용 | 배치 수·몸과 검 부착·화상 시간 |
| 돌격·착지 충격·접힌 출발점 | B13 균열 + A06/A07 접촉 공유 | 기존 기사 잔영·회전 검·재사용 대기시간 |
| 시체 폭발의 보라 잔연 | B17을 재색칠하거나 생략 | 폭발 중심은 A05와 공유 |
| 체력 재생·회복·두 번째 새벽·성역·흡혈·치명 회복 | B16 입자 공유. 과밀하면 회복 표시 빈도 제한 | 실제 회복 발생 이벤트 연결 필요 |
| 기절·감속·탈진 | 기존 몸 색변경과 소수의 국소 입자. 탈진 방울은 B18을 재색칠 가능 | 캐릭터 전체를 둘러싼 새로운 고리 추가 금지 |
| 레벨업·경험치 획득·보스 처치 보상 | 기존 픽셀 십자/점 입자 유지, `impact.png`를 작게 가공 가능 | 상승 이동·진행 표시·디스플레이 해상도 텍스트 |
| 수호 구슬/구슬 성좌 | 20번 정적 구슬을 111번 핵 맥동의 기준으로 사용 | 실제 궤도와 구슬 개수 |
| 검 인형/분신·유체화·잔영·인과의 매듭 | 기존 `knight.png`와 `sabre.png` 축소·재색칠 | 실제 포즈·시간 기록·스캔라인·실루엣 잔상 |

## 이미지로 고정하지 않을 부분

- 모든 적 공격 예고의 **점선**, 조준선, 돌진 화살표, 안전한 틈, 퓨즈 진행, 공격 방향. 활성 판정은 **실선**으로 유지합니다.
- 실제 판정 반경·장판 경계·링의 진행·원뿔 각도·공격 레인의 길이. 이미지의 장식 외곽이 판정으로 오해되지 않도록 분리합니다.
- 보호막 거품, 무적·받아치기의 유효 시간, 간수 사슬의 곡선, 두 대상 사이 연쇄 번개.
- 검벽의 연속적인 바람 커튼과 시간에 따라 바뀌는 휘어짐. 검 여러 자루를 배열한 새 벽 그림은 현재 디자인과 맞지 않습니다.
- 검 궤적·역회전·찌르기·쌍검·무지개 검·이동 잔상. 기존 검과 캐릭터의 실제 자세를 계속 사용합니다.
- 시간 정원의 바늘·눈금, 수호 성역의 실제 범위, 시간 왜곡·중력장, 충전·쿨타임·표식 남은 시간.
- 보스 아레나 경계, 풍선 줄·수문장 연결선, 전령의 음표, 대장장이의 열 표시, 화면 밖 방향 표시, 체력·보호막 막대.
- 피해 숫자·이름·UI 텍스트와 절차적 작은 입자는 디스플레이 해상도로 그립니다. 화면 전체를 픽셀화하지 않습니다.
- `nova` 렌더러는 남아 있지만 현재 선택 가능한 증강은 아닙니다. 현재 별빛 폭발 `devourerStar`는 적별 `aug:star` 피해로 전달되어 일반 impact를 사용합니다. 둘을 같은 이펙트로 취급하거나 새 nova 이미지를 만들지 않습니다.
- `gate` 렌더 분기와 `twin-gate.png` 아이콘은 남아 있지만 현재 `bookVisuals()`는 gate를 생성하지 않습니다. 실제 제작 대상으로 올리지 않습니다.
- 일반 스탯·대기시간·충전 수·피해 계수·검 개수만 바꾸는 증강에는 항목별 신규 이미지를 만들지 않습니다.

근거: [skillZoneFx.js](frontend/src/skillZoneFx.js), [mapdraw.js](frontend/src/mapdraw.js), [defenseFx.js](frontend/src/defenseFx.js), [levelUpEffect.js](frontend/src/levelUpEffect.js), [skillCasts.js](frontend/src/skillCasts.js).

## 이미 존재하는 이펙트 이미지 전체

다음 PNG들은 `frontend/src/assets/pixel/effects/`에 존재합니다. 정적 PNG를 기준으로 만든 애니메이션 요청은 위 애니메이션 제작 목록에 기록합니다. 실제 등록은 [mapdraw.js](frontend/src/mapdraw.js#L62), 기존 애니메이션 프레임 선택은 [hazardAnimation.js](frontend/src/hazardAnimation.js)에서 확인했습니다.

| 기존 이미지 | PNG 크기 | 형태 |
| --- | --- | --- |
| [burrow-strike.png](frontend/src/assets/pixel/effects/burrow-strike.png) | 50×35 | 기존 정적 소재 |
| [cannonball.png](frontend/src/assets/pixel/effects/cannonball.png) | 34×34 | 기존 정적 소재 |
| [crescent.png](frontend/src/assets/pixel/effects/crescent.png) | 50×21 | 기존 정적 소재 |
| [feather.png](frontend/src/assets/pixel/effects/feather.png) | 13×34 | 기존 정적 소재 |
| [flame-jet-animation.png](frontend/src/assets/pixel/effects/flame-jet-animation.png) | 528×38 | 기존 8프레임 가로 시트 |
| [flame-jet.png](frontend/src/assets/pixel/effects/flame-jet.png) | 66×33 | 기존 정적 소재 |
| [forge-flame.png](frontend/src/assets/pixel/effects/forge-flame.png) | 66×14 | 기존 정적 소재 |
| [forge-slam.png](frontend/src/assets/pixel/effects/forge-slam.png) | 47×50 | 기존 정적 소재 |
| [frost.png](frontend/src/assets/pixel/effects/frost.png) | 33×34 | 기존 정적 소재 |
| [glass.png](frontend/src/assets/pixel/effects/glass.png) | 15×34 | 기존 정적 소재 |
| [impact.png](frontend/src/assets/pixel/effects/impact.png) | 50×50 | 기존 정적 소재 |
| [lantern.png](frontend/src/assets/pixel/effects/lantern.png) | 21×34 | 기존 정적 소재 |
| [mud.png](frontend/src/assets/pixel/effects/mud.png) | 29×34 | 기존 정적 소재 |
| [phoenix.png](frontend/src/assets/pixel/effects/phoenix.png) | 22×48 | 기존 정적 소재 |
| [potion-blue.png](frontend/src/assets/pixel/effects/potion-blue.png) | 22×34 | 기존 정적 소재 |
| [potion-green.png](frontend/src/assets/pixel/effects/potion-green.png) | 22×34 | 기존 정적 소재 |
| [potion-red.png](frontend/src/assets/pixel/effects/potion-red.png) | 22×34 | 기존 정적 소재 |
| [potion-splash.png](frontend/src/assets/pixel/effects/potion-splash.png) | 50×43 | 기존 정적 소재 |
| [resonance-ripple-animation.png](frontend/src/assets/pixel/effects/resonance-ripple-animation.png) | 144×50 | 기존 4프레임 가로 시트 |
| [resonance-ripple.png](frontend/src/assets/pixel/effects/resonance-ripple.png) | 35×49 | 기존 정적 소재 |
| [rhythm-bar.png](frontend/src/assets/pixel/effects/rhythm-bar.png) | 66×12 | 기존 정적 소재 |
| [root-bog.png](frontend/src/assets/pixel/effects/root-bog.png) | 66×64 | 기존 정적 소재 |
| [root-burst-animation.png](frontend/src/assets/pixel/effects/root-burst-animation.png) | 300×49 | 기존 6프레임 가로 시트 |
| [root-burst.png](frontend/src/assets/pixel/effects/root-burst.png) | 48×50 | 기존 정적 소재 |
| [root-strand.png](frontend/src/assets/pixel/effects/root-strand.png) | 66×12 | 기존 정적 소재 |
| [seed-trap.png](frontend/src/assets/pixel/effects/seed-trap.png) | 50×49 | 기존 정적 소재 |
| [seed.png](frontend/src/assets/pixel/effects/seed.png) | 29×34 | 기존 정적 소재 |
| [shield-break.png](frontend/src/assets/pixel/effects/shield-break.png) | 50×50 | 기존 정적 소재 |
| [sickle.png](frontend/src/assets/pixel/effects/sickle.png) | 24×24 | 기존 정적 소재 |
| [spark.png](frontend/src/assets/pixel/effects/spark.png) | 15×34 | 기존 정적 소재 |
| [spit-red.png](frontend/src/assets/pixel/effects/spit-red.png) | 24×34 | 기존 정적 소재 |
| [spit.png](frontend/src/assets/pixel/effects/spit.png) | 24×34 | 기존 정적 소재 |
| [wheel.png](frontend/src/assets/pixel/effects/wheel.png) | 34×34 | 기존 정적 소재 |
| [wind-wisp.png](frontend/src/assets/pixel/effects/wind-wisp.png) | 49×17 | 기존 정적 소재 |

적 투사체의 `spear`는 `lancer-spear.png`, `sabreWave`는 `sabre.png`를 사용합니다. 적 wheel·sickle·seed·glass·feather·spit·lantern·mud·frost·spark·cannonball·물약은 위 목록에 소재가 있습니다. 대장장이·뿌리왕·폭풍가오리·공명 보스·철지네의 기존 고유 공격도 해당 소재를 재사용합니다. 종지기 일반 파동에는 기존 resonance-ripple을 연결할 수 있습니다. 새로운 프레임은 현 애니메이션 8/6/4프레임을 다시 생성하라는 뜻이 아닙니다.

## 현재 능력 목록 대조

현재 `gameRules.SKILLS` 15개, `SPELLS` 15개, `AUGMENTS` 158개를 대조했습니다. 아래 표는 현재 선택 목록 기준입니다. 별도 프롬프트가 없는 항목은 기존 캐릭터·검·공용 소재·판정 도형으로 처리합니다. 과거 아이콘 파일만 있는 항목은 현재 능력으로 세지 않습니다.

### 스킬·주문 30개

| 이름 · ID | 제작·재사용 판단 |
| --- | --- |
| 역회전 베기 · `reverse` | 기존 sabre + 코드 궤적 |
| 거대 검 · `giant` | 기존 sabre 크기 변경 |
| 회전 가속 · `accel` | 기존 sabre 회전·궤적 |
| 찌르기 · `thrust` | 기존 sabre + 코드 찌르기 |
| 돌진 베기 · `dash` | 기존 sabre + 실제 자세 기반 리본 |
| 쌍검 · `twinBlade` | 기존 sabre 복제 |
| 검 포탑 · `turret` | 기존 sword-turret/base + sabre |
| 부메랑 · `boomerang` | `313-teal-glass-boomerang`의 청록색 유리 투척검(26×64)을 기본 투척과 부메랑 군집에 씁니다. 보이는 날의 픽셀 외곽을 직사각형으로 묶어 공격 판정에 적용합니다. |
| 내려찍기 · `slam` | A07/A08 재색칠, 실제 충격 범위는 코드 |
| 십자 검흔 · `crossScar` | 기존 crescent/impact 편집 + 가변 선 |
| 바늘비 · `needleRain` | 기존 sabre 축소, 마지막 바늘 재색칠 |
| 발도 · `iaido` | 기존 검선 편집 + 코드 경로 |
| 톱날 투척 · `sawThrow` | A01 |
| 받아치기 · `parryStance` | 코드 방어 타이밍 + 기존 impact |
| 검벽 · `swordWall` | 코드 바람 커튼 + 기존 wind-wisp/A09 |
| 돌격 · `blink` | B13 선택, 기존 기사·검 유지 |
| 유체화 · `ghost` | 기존 knight 실루엣 |
| 회복 · `heal` | B16 선택, 새 입자 이벤트 연결 필요 |
| 점화 · `ignite` | A09 |
| 방벽 · `barrier` | 코드 보호막 + 기존 shield-break |
| 탈진 · `exhaust` | 몸 색변경·국소 방울, 범위는 코드 |
| 벼락 · `smite` | A06 착탄, 벼락 경로는 코드 |
| 거울 방패 · `mirrorShield` | 코드 보호 경계 + 기존 impact |
| 검막 · `bladeVeil` | 코드 보호막 + 기존 shield-break |
| 미끼 · `decoy` | 기존 knight + glass/shield-break 파편 편집 |
| 눈표 · `markShot` | A11 |
| 피의 연료 · `bloodFuel` | A09, 회복은 B16 선택 |
| 동결 파동 · `freezeWave` | 기존 frost 편집 + 코드 파동 |
| 불굴의 맹세 · `oath` | 코드 방어 시간, 회복은 B16 선택 |
| 생명의 닻 · `lifeAnchor` | A12 |

### 증강 158개

아래의 ‘공용 처리’는 해당 증강에 전용 생성물을 배정하지 않는다는 뜻입니다. 시각 변화가 있으면 기존 검·캐릭터·코드 및 위 공용 소재로 표현합니다.

| 이름 · ID | 제작·재사용 판단 |
| --- | --- |
| 날쌘 궤도 · `spin` | 공용 처리 · 별도 신규 생성 없음 |
| 바람의 호흡 · `haste` | 공용 처리 · 별도 신규 생성 없음 |
| 팽이 · `top` | 공용 처리 · 별도 신규 생성 없음 |
| 회오리 베기 · `cyclone` | 공용 처리 · 별도 신규 생성 없음 |
| 장검 · `length` | 공용 처리 · 별도 신규 생성 없음 |
| 거인의 호흡 · `duration` | 공용 처리 · 별도 신규 생성 없음 |
| 긴 창끝 · `reach` | 공용 처리 · 별도 신규 생성 없음 |
| 예리한 일격 · `pierce` | 공용 처리 · 별도 신규 생성 없음 |
| 질주 칼날 · `runner` | 공용 처리 · 별도 신규 생성 없음 |
| 가벼운 발 · `fleet` | 공용 처리 · 별도 신규 생성 없음 |
| 단단한 피부 · `armor` | 공용 처리 · 별도 신규 생성 없음 |
| 수확의 칼날 · `harvest` | 공용 처리 · 별도 신규 생성 없음 |
| 먼 비행 · `longThrow` | 공용 처리 · 별도 신규 생성 없음 |
| 가속 돌진 · `momentum` | 공용 처리 · 별도 신규 생성 없음 |
| 역류 · `reverse` | 공용 처리 · 별도 신규 생성 없음 |
| 연쇄 · `chain` | 공용 처리 · 별도 신규 생성 없음 |
| 피의 갈증 · `bloodlust` | 공용 처리, 회복 입자는 B16 선택 |
| 중량 · `knockback` | 공용 처리 · 별도 신규 생성 없음 |
| 칼끝 일격 · `tip` | 공용 처리 · 별도 신규 생성 없음 |
| 흡혈 · `vampire` | 공용 처리, 회복 입자는 B16 선택 |
| 쌍날검 · `doubleEdge` | 공용 처리 · 별도 신규 생성 없음 |
| 추격 · `pursuit` | 공용 처리 · 별도 신규 생성 없음 |
| 처형 · `execute` | 공용 처리 · 별도 신규 생성 없음 |
| 반격 · `riposte` | 공용 처리 · 별도 신규 생성 없음 |
| 전리품 · `spoils` | 공용 처리 · 별도 신규 생성 없음 |
| 가시 갑옷 · `thorns` | 공용 처리 · 별도 신규 생성 없음 |
| 포병대 · `turretTwin` | 공용 처리 · 별도 신규 생성 없음 |
| 여진 · `aftershock` | A07/A08 재색칠 |
| 들불 · `wildfire` | 공용 처리 · 별도 신규 생성 없음 |
| 칼춤 · `frenzy` | 공용 처리 · 별도 신규 생성 없음 |
| 첫 박자 · `firstBeat` | 공용 처리 · 별도 신규 생성 없음 |
| 경험의 향기 · `scent` | 공용 처리 · 별도 신규 생성 없음 |
| 치명 검식 · `critEdge` | 공용 처리, 치명 접촉은 B15 선택 |
| 날카로운 눈 · `keenEye` | 공용 처리 · 별도 신규 생성 없음 |
| 급소 가격 · `heavyCrit` | 공용 처리 · 별도 신규 생성 없음 |
| 칼끝 급소 · `critTip` | 공용 처리, 치명 접촉은 B15 선택 |
| 정밀 찌르기 · `critThrust` | 공용 처리, 치명 접촉은 B15 선택 |
| 숨 고르기 · `breather` | 공용 처리, 회복 입자는 B16 선택 |
| 분신 지휘 · `turretCommand` | 기존 기사·검·포탑 재사용 |
| 태풍 · `tempest` | 공용 처리 · 별도 신규 생성 없음 |
| 지각 붕괴 · `quake` | A07/A08 재색칠 |
| 거상 · `colossus` | 공용 처리 · 별도 신규 생성 없음 |
| 유리 대포 · `glassCannon` | 공용 처리 · 별도 신규 생성 없음 |
| 쌍아 · `twin` | 공용 처리 · 별도 신규 생성 없음 |
| 광전사 · `berserk` | 공용 처리 · 별도 신규 생성 없음 |
| 분신 · `mirror` | 기존 knight/sabre |
| 불사 · `immortal` | 공용 처리, 회복 입자는 B16 선택 |
| 수호 구슬 · `orb` | B20 선택 |
| 시체 폭발 · `corpseBomb` | A05 재색칠 + B17 선택 |
| 단두대 · `guillotine` | 공용 처리 · 별도 신규 생성 없음 |
| 착지 충격 · `blinkStrike` | B13/A07 재색칠 공유 |
| 빚진 힘 · `debt` | 공용 처리 · 별도 신규 생성 없음 |
| 피의 치명 · `critHeal` | 공용 처리, 회복 입자는 B16 선택 |
| 치명 연쇄 · `critChain` | A06 접점, 연쇄선은 코드 |
| 확인 사살 · `critExecute` | 공용 처리, 치명 접촉은 B15 선택 |
| 치명 충격 · `critShock` | 공용 처리, 치명 접촉은 B15 선택 |
| 몰아치기 · `critStreak` | 공용 처리, 치명 접촉은 B15 선택 |
| 추가 검 · `extraBlade` | 공용 처리 · 별도 신규 생성 없음 |
| 시간 왜곡 · `chrono` | 코드 실제 범위 |
| 반사 · `parry` | 기존 impact + 반환 투사체 재색칠 |
| 구슬 성좌 · `orbPrism` | B20 선택, 코드 궤도 |
| 치명 폭발 · `critBurst` | A05 재색칠 |
| 필살 · `critLord` | 공용 처리, 치명 접촉은 B15 선택 |
| 연쇄 번개 · `lightning` | A06 접점, 연쇄선은 코드 |
| 검의 폭풍 · `bladeStorm` | 공용 처리 · 별도 신규 생성 없음 |
| 뇌신 · `stormLord` | A06 접점 공유 |
| 영구 기관 · `perpetual` | 공용 처리 · 별도 신규 생성 없음 |
| 거인화 · `titanForm` | 공용 처리 · 별도 신규 생성 없음 |
| 연쇄 폭발 · `chainReaction` | A05 공유 |
| 폭풍의 계산 · `stormMath` | 공용 처리 · 별도 신규 생성 없음 |
| 삶과 죽음의 경계 · `brink` | 공용 처리, 회복 입자는 B16 선택 |
| 수호 검진 · `guardians` | 공용 처리 · 별도 신규 생성 없음 |
| 흡혈 군주 · `vampLord` | 공용 처리, 회복 입자는 B16 선택 |
| 중력장 · `gravity` | 코드 실제 범위 |
| 역회전 잔상 · `xQ01` | 기존 sabre 실루엣 |
| 꿰맨 상처 · `xQ02` | B19 선택, 출혈 표시 연결 필요 |
| 손끝 조종 · `xQ03` | 공용 처리 · 별도 신규 생성 없음 |
| 정확한 교점 · `xQ05` | 공용 처리 · 별도 신규 생성 없음 |
| 마지막 바늘 · `xQ07` | 기존 sabre 재색칠 |
| 지평선 절단 · `horizon` | 기존 검선 편집 + 가변 길이 |
| 납도 · `xQ08` | 공용 처리 · 별도 신규 생성 없음 |
| 이빨의 왕 · `xQ10` | A01 + 공용 파열 |
| 거인의 뒷날 · `xW01` | 공용 처리 · 별도 신규 생성 없음 |
| 완벽한 박자 · `xW02` | 공용 처리 · 별도 신규 생성 없음 |
| 깨지는 칼집 · `xW03` | 기존 shield-break/glass |
| 오목 거울 · `xW07` | `305-concave-mirror-facet` · 32×16 거울 조각을 실제 방어 경계 안쪽에 여섯 개 배치합니다. |
| 불타는 검벽 · `xW08` | 코드 검벽 + A09 공유 |
| 급정거 · `xE02` | 공용 처리 · 별도 신규 생성 없음 |
| 엇박 쌍검 · `xR01` | 공용 처리 · 별도 신규 생성 없음 |
| 회수 명령 · `xR02` | 기존 sabre 재사용 |
| 중심 타격 · `xR03` | A07 공유 |
| 접힌 출발점 · `xD01` | B13 선택 + 기존 기사·검 |
| 긴 보폭 · `xD02` | 공용 처리 · 별도 신규 생성 없음 |
| 정밀 벼락 · `xD03` | A06 착탄 공유 |
| 가짜의 최후 · `xD04` | 기존 glass 재색칠 |
| 눈길 개척 · `xD05` | A11 + 기존 frost 가공·코드 냉기 궤적 + 공용 착지 파열 |
| 방벽 파편 · `xF02` | 기존 shield-break/glass |
| 탈진 고리 · `xF03` | 공용 처리 · 별도 신규 생성 없음 |
| 재점화 · `xF04` | A09 공유 |
| 불완전 연소 · `xF07` | A09 공유 |
| 빙판 깨기 · `xF08` | 기존 frost 편집 |
| 튼튼한 닻줄 · `xF11` | A12 공유 |
| 성벽 포대 · `combo2` | 공용 처리 · 별도 신규 생성 없음 |
| 눈표 처형식 · `combo5` | 공용 처리 · 별도 신규 생성 없음 |
| 서리 갑주 · `frostMail` | 기존 frost 편집 |
| 혈인 · `bloodSeal` | A04 |
| 검집의 여유 · `sheath` | 공용 처리 · 별도 신규 생성 없음 |
| 아픈 만큼 단단하게 · `toughen` | 공용 처리 · 별도 신규 생성 없음 |
| 마른 장작 · `kindling` | 공용 처리 · 별도 신규 생성 없음 |
| 작은 서리 · `frostlet` | 기존 frost 편집 |
| 빗겨 맞히기 · `glance` | 공용 처리 · 별도 신규 생성 없음 |
| 빠른 수습 · `tidy` | 공용 처리 · 별도 신규 생성 없음 |
| 무게 중심 · `balance` | 공용 처리 · 별도 신규 생성 없음 |
| 작은 승리 · `smallWin` | 공용 처리 · 별도 신규 생성 없음 |
| 남겨진 열기 · `heatLeft` | 공용 처리 · 별도 신규 생성 없음 |
| 상처 수집가 · `scarCollector` | 공용 처리 · 별도 신규 생성 없음 |
| 빈틈 채우기 · `fillGap` | 공용 처리 · 별도 신규 생성 없음 |
| 끝을 보는 자 · `tipWatch` | 공용 처리 · 별도 신규 생성 없음 |
| 피할 자리 · `escape` | 공용 처리 · 별도 신규 생성 없음 |
| 회전의 경제 · `turnEconomy` | 공용 처리 · 별도 신규 생성 없음 |
| 반짝이는 파편 · `shards` | 기존 glass/shield-break |
| 메아리 검술 · `echoArt` | 기존 기사·검 + 충전 도형 |
| 칼날 성운 · `nebula` | 기존 sabre 복제·색변환 |
| 회복의 반대편 · `healToHarm` | 공용 처리 · 별도 신규 생성 없음 |
| 선명한 약점 · `weakSpot` | 공용 처리 · 별도 신규 생성 없음 |
| 지연된 파국 · `doom` | 공용 처리 · 별도 신규 생성 없음 |
| 네 가지 호흡 · `fourBreaths` | 공용 처리 · 별도 신규 생성 없음 |
| 보복 포화 · `thornCloak` | 공용 처리 · 별도 신규 생성 없음 |
| 수호 성역 · `sanctuary` | 코드 범위·룬, 회복은 B16 선택 |
| 시간 갑피 · `timeShell` | 공용 처리 · 별도 신규 생성 없음 |
| 움직이는 성채 · `fortress` | 공용 처리 · 별도 신규 생성 없음 |
| 갈고리 발걸음 · `hookStep` | 공용 처리 · 별도 신규 생성 없음 |
| 잔영 보법 · `afterimage` | 기존 knight/sabre + 코드 리본 |
| 연쇄 돌입 · `chainRush` | 기존 검선/캐릭터 + 이동 |
| 후퇴 검풍 · `retreatGust` | 기존 crescent/wind-wisp |
| 박자 걷기 · `beatWalk` | 공용 처리 · 별도 신규 생성 없음 |
| 자력 도약 · `magnetLeap` | 기존 검선 + A07 재색칠 착지 |
| 포탑 중력장 · `turretWell` | A03 공유 |
| 폭풍의 궤적 · `stormTrail` | 코드 장판 + 기존 wind-wisp 선택 |
| 불사조 검무 · `phoenix` | 기존 phoenix |
| 검우 · `bladeRain` | 기존 sabre |
| 중력 우물 · `gravityWell` | A03 + 종료 파열 A05 재색칠 |
| 집행 원 · `execCircle` | B14 선택 |
| 시간 정원 · `timeGarden` | 코드 시계와 범위 |
| 검왕의 행진 · `kingsMarch` | 기존 sabre 복제 |
| 초승달 검기 · `crescent` | 기존 crescent + 코드 부채꼴 |
| 전투 깃발 · `warBanner` | 기존 banner-flag 재색칠 |
| 잿불 꽃 · `emberBloom` | A02 |
| 두 번째 새벽 · `secondDawn` | B16 선택, 새 회복 입자 연결 필요 |
| 일곱 빛의 검왕 · `rainbowKing` | 기존 sabre 색변환 |
| 시간을 가르는 자 · `timeSplitter` | 기존 기사·검 + 코드 시계/충전 |
| 끝나지 않는 검무 · `endlessDance` | 공용 처리 · 별도 신규 생성 없음 |
| 무한 공방의 심장 · `workshopHeart` | 기존 knight/sabre 축소·금색 필터 |
| 인과의 매듭 · `causalKnot` | 기존 기사·검 + 과거 위치 연결 |
| 별빛 폭발 · `devourerStar` | 적별 일반 impact 재사용. 전용 별빛 접점을 원하면 A06 재색칠 + 이벤트 연결 |
| 여명의 용광로 · `dawnForge` | 공용 검·보호막·불꽃/파열 재사용 |
| 혼돈의 합주 · `chaosConcert` | 발생하는 기존 공격 소재 재사용 |

## 상단 바 증강 아이콘

2026-12-02 · 보유 증강의 자동 발동과 플레이어 단위 조건부 발동·충전을 상단 바에서 표시할 때 사용할 아트입니다. 독립 슬롯의 실루엣은 32×32픽셀 정지 아이콘으로 준비합니다. 기존 그림이 명확한 경우 정지 프레임을 뽑거나 색과 슬롯 표식을 보강해 사용합니다. 아래의 기존 PNG 경로는 `frontend/src/assets/pixel/` 기준입니다.

- 자동 발동 108종 중 새로 등록한 39종과 기존 소재·제작 요청을 재사용하는 69종입니다.
- 조건부 발동·충전 후보 중 새로 등록한 39종과 기존 소재를 재사용하는 44종입니다. 수호 구슬, 구슬 성좌, 별무리 사격은 하나의 충전 아이콘을 공유합니다.
- 시너지 아이콘은 기존 문장과 등록된 제작 요청을 활용합니다. 발동이 두 가지인 변칙과 검의 공명은 같은 문장을 공유하고 슬롯 표시로 구분합니다.
- 대상마다 따로 도는 대기시간과 활성 스킬·장판의 피해 틱은 개별 아이콘 요청에서 제외했습니다.

2026-12-03 · 아래 자동 발동과 조건부 발동·충전 아이콘 `224`~`301`을 보유 증강 HUD, 증강 선택 화면, 도감에 연결했습니다.

### 자동 발동

| 증강 | Web UI 항목 |
| --- | --- |
| 시간 정지 · `timeStop` | [224-augment-hud-time-stop](http://127.0.0.1:3003/#224-augment-hud-time-stop) |
| 고무고무 팔 · `elasticArm` | [225-augment-hud-elastic-arm](http://127.0.0.1:3003/#225-augment-hud-elastic-arm) |
| 레이저 포인터 · `laserPointer` | [226-augment-hud-laser-pointer](http://127.0.0.1:3003/#226-augment-hud-laser-pointer) |
| 파멸의 룰렛 · `doomRoulette` | [227-augment-hud-doom-roulette](http://127.0.0.1:3003/#227-augment-hud-doom-roulette) |
| 중력 반전 · `gravityFlip` | [228-augment-hud-gravity-flip](http://127.0.0.1:3003/#228-augment-hud-gravity-flip) |
| 중력 장난감 · `gravityToy` | [229-augment-hud-gravity-toy](http://127.0.0.1:3003/#229-augment-hud-gravity-toy) |
| 거울 방 · `mirrorRoom` | [230-augment-hud-mirror-room](http://127.0.0.1:3003/#230-augment-hud-mirror-room) |
| 체력바 교환 · `hpSwap` | [231-augment-hud-hp-swap](http://127.0.0.1:3003/#231-augment-hud-hp-swap) |
| 디스코 볼 · `discoBall` | [232-augment-hud-disco-ball](http://127.0.0.1:3003/#232-augment-hud-disco-ball) |
| 원소 술사 · `elementalist` | [233-augment-hud-elementalist](http://127.0.0.1:3003/#233-augment-hud-elementalist) |
| 드래곤 브레스 · `dragonBreath` | [234-augment-hud-dragon-breath](http://127.0.0.1:3003/#234-augment-hud-dragon-breath) |
| 무작위 증강 체험 · `randomAugmentTrial` | [235-augment-hud-random-augment-trial](http://127.0.0.1:3003/#235-augment-hud-random-augment-trial) |
| 스킬 룰렛 · `skillRoulette` | [236-augment-hud-skill-roulette](http://127.0.0.1:3003/#236-augment-hud-skill-roulette) |
| 보스 러시 · `bossRush` | [237-augment-hud-boss-rush](http://127.0.0.1:3003/#237-augment-hud-boss-rush) |
| 빛의 속도로 베기 · `lightspeedSlash` | [238-augment-hud-lightspeed-slash](http://127.0.0.1:3003/#238-augment-hud-lightspeed-slash) |
| 자폭 위성 · `suicideSatellite` | [239-augment-hud-suicide-satellite](http://127.0.0.1:3003/#239-augment-hud-suicide-satellite) |
| 파워 존 · `powerZone` | [240-augment-hud-power-zone](http://127.0.0.1:3003/#240-augment-hud-power-zone) |
| 실시간 교체 · `spellSwapper` | [241-augment-hud-spell-swapper](http://127.0.0.1:3003/#241-augment-hud-spell-swapper) |
| 보스 변신 · `bossTransform` | [242-augment-hud-boss-transform](http://127.0.0.1:3003/#242-augment-hud-boss-transform) |
| 미니 게임 · `ringMiniGame` | [243-augment-hud-ring-mini-game](http://127.0.0.1:3003/#243-augment-hud-ring-mini-game) |
| 스킬 복사기 · `skillCopier` | [244-augment-hud-skill-copier](http://127.0.0.1:3003/#244-augment-hud-skill-copier) |
| 그림자 군단 · `shadowLegion` | [245-augment-hud-shadow-legion](http://127.0.0.1:3003/#245-augment-hud-shadow-legion) |
| 혼돈의 검 · `chaosBlade` | [246-augment-hud-chaos-blade](http://127.0.0.1:3003/#246-augment-hud-chaos-blade) |
| 더블 오어 낫싱 · `doubleOrNothing` | [247-augment-hud-double-or-nothing](http://127.0.0.1:3003/#247-augment-hud-double-or-nothing) |
| 황금 양면 동전 · `goldenCoinFlip` | [248-augment-hud-golden-coin-flip](http://127.0.0.1:3003/#248-augment-hud-golden-coin-flip) |
| 카지노 로얄 · `casinoRoyale` | [249-augment-hud-casino-royale](http://127.0.0.1:3003/#249-augment-hud-casino-royale) |
| 무한의 검제 · `unlimitedBladeWorks` | [250-augment-hud-unlimited-blade-works](http://127.0.0.1:3003/#250-augment-hud-unlimited-blade-works) |
| 영혼 결속 · `soulBond` | [251-augment-hud-soul-bond](http://127.0.0.1:3003/#251-augment-hud-soul-bond) |
| 미래에서 빌린 힘 · `borrowedPower` | [252-augment-hud-borrowed-power](http://127.0.0.1:3003/#252-augment-hud-borrowed-power) |
| 검집의 여유 · `sheath` | [253-augment-hud-sheath](http://127.0.0.1:3003/#253-augment-hud-sheath) |
| 기어 변속 · `gearShift` | [254-augment-hud-gear-shift](http://127.0.0.1:3003/#254-augment-hud-gear-shift) |
| 검들의 합창 · `swordChorus` | [255-augment-hud-sword-chorus](http://127.0.0.1:3003/#255-augment-hud-sword-chorus) |
| 검의 산책 · `bladeWalk` | [256-augment-hud-blade-walk](http://127.0.0.1:3003/#256-augment-hud-blade-walk) |
| 볼링공 변신 · `bowlingBall` | [257-augment-hud-bowling-ball](http://127.0.0.1:3003/#257-augment-hud-bowling-ball) |
| 주사위 검술 · `diceSword` | [258-augment-hud-dice-sword](http://127.0.0.1:3003/#258-augment-hud-dice-sword) |
| 무한 검집 · `endlessScabbard` | [259-augment-hud-endless-scabbard](http://127.0.0.1:3003/#259-augment-hud-endless-scabbard) |
| 기계식 태엽 검 · `windupClockBlade` | [260-augment-hud-windup-clock-blade](http://127.0.0.1:3003/#260-augment-hud-windup-clock-blade) |
| 무한 공방의 심장 · `workshopHeart` | [261-augment-hud-workshop-heart](http://127.0.0.1:3003/#261-augment-hud-workshop-heart) |
| 저축된 마나 · `savedMana` | [262-augment-hud-saved-mana](http://127.0.0.1:3003/#262-augment-hud-saved-mana) |

### 조건부 발동과 충전

| 증강 | Web UI 항목 |
| --- | --- |
| 무게 중심 · `balance` | [263-augment-hud-balance](http://127.0.0.1:3003/#263-augment-hud-balance) |
| 어리둥절 · `bewildered` | [264-augment-hud-bewildered](http://127.0.0.1:3003/#264-augment-hud-bewildered) |
| 피의 방패 · `bloodShield` | [265-augment-hud-blood-shield](http://127.0.0.1:3003/#265-augment-hud-blood-shield) |
| 피의 폭풍 · `bloodStorm` | [266-augment-hud-blood-storm](http://127.0.0.1:3003/#266-augment-hud-blood-storm) |
| 혼돈의 합주 · `chaosConcert` | [267-augment-hud-chaos-concert](http://127.0.0.1:3003/#267-augment-hud-chaos-concert) |
| 콤보 마스터 · `comboMaster` | [268-augment-hud-combo-master](http://127.0.0.1:3003/#268-augment-hud-combo-master) |
| 충돌 반사 검 · `contactCounterBlade` | [269-augment-hud-contact-counter-blade](http://127.0.0.1:3003/#269-augment-hud-contact-counter-blade) |
| 여명의 용광로 · `dawnForge` | [270-augment-hud-dawn-forge](http://127.0.0.1:3003/#270-augment-hud-dawn-forge) |
| 죽음의 도미노 · `deathDomino` | [271-augment-hud-death-domino](http://127.0.0.1:3003/#271-augment-hud-death-domino) |
| 지연된 파국 · `doom` | [272-augment-hud-doom](http://127.0.0.1:3003/#272-augment-hud-doom) |
| 역류하는 원소 · `elementReverse` | [273-augment-hud-element-reverse](http://127.0.0.1:3003/#273-augment-hud-element-reverse) |
| 끝나지 않는 검무 · `endlessDance` | [274-augment-hud-endless-dance](http://127.0.0.1:3003/#274-augment-hud-endless-dance) |
| 네 가지 호흡 · `fourBreaths` | [275-augment-hud-four-breaths](http://127.0.0.1:3003/#275-augment-hud-four-breaths) |
| 빗겨 맞히기 · `glance` | [276-augment-hud-glance](http://127.0.0.1:3003/#276-augment-hud-glance) |
| 원한 · `grudge` | [277-augment-hud-grudge](http://127.0.0.1:3003/#277-augment-hud-grudge) |
| 처치 연쇄 반응 · `killChain` | [278-augment-hud-kill-chain](http://127.0.0.1:3003/#278-augment-hud-kill-chain) |
| 전투 회피 · `nearMiss` | [279-augment-hud-near-miss](http://127.0.0.1:3003/#279-augment-hud-near-miss) |
| 칼날 성운 · `nebula` | [280-augment-hud-nebula](http://127.0.0.1:3003/#280-augment-hud-nebula) |
| 평화주의자의 역습 · `pacifistCounter` | [281-augment-hud-pacifist-counter](http://127.0.0.1:3003/#281-augment-hud-pacifist-counter) |
| 기세 축적 · `risingFervor` | [282-augment-hud-rising-fervor](http://127.0.0.1:3003/#282-augment-hud-rising-fervor) |
| 상처 수집가 · `scarCollector` | [283-augment-hud-scar-collector](http://127.0.0.1:3003/#283-augment-hud-scar-collector) |
| 즉석 복권 · `scratchTicket` | [284-augment-hud-scratch-ticket](http://127.0.0.1:3003/#284-augment-hud-scratch-ticket) |
| 자폭 버튼 · `selfDestruct` | [285-augment-hud-self-destruct](http://127.0.0.1:3003/#285-augment-hud-self-destruct) |
| 타임 루프 · `timeLoop` | [286-augment-hud-time-loop](http://127.0.0.1:3003/#286-augment-hud-time-loop) |
| 아픈 만큼 단단하게 · `toughen` | [287-augment-hud-toughen](http://127.0.0.1:3003/#287-augment-hud-toughen) |
| 회전의 경제 · `turnEconomy` | [288-augment-hud-turn-economy](http://127.0.0.1:3003/#288-augment-hud-turn-economy) |
| 조커 주문 · `wildCardSpell` | [289-augment-hud-wild-card-spell](http://127.0.0.1:3003/#289-augment-hud-wild-card-spell) |
| 일격 필살 · `oneStrikeKill` | [290-augment-hud-one-strike-kill](http://127.0.0.1:3003/#290-augment-hud-one-strike-kill) |
| 역순 연쇄 초기화 · `reverseChainReset` | [291-augment-hud-reverse-chain-reset](http://127.0.0.1:3003/#291-augment-hud-reverse-chain-reset) |
| 잭팟 폭주 · `jackpotOverdrive` | [292-augment-hud-jackpot-overdrive](http://127.0.0.1:3003/#292-augment-hud-jackpot-overdrive) |
| 지우개 검 · `eraserSword` | [293-augment-hud-eraser-sword](http://127.0.0.1:3003/#293-augment-hud-eraser-sword) |
| 줄타기 · `tightrope` | [294-augment-hud-tightrope](http://127.0.0.1:3003/#294-augment-hud-tightrope) |
| 분신 스왑 · `cloneSwap` | [295-augment-hud-clone-swap](http://127.0.0.1:3003/#295-augment-hud-clone-swap) |
| 바닥 그림 · `floorDrawing` | [296-augment-hud-floor-drawing](http://127.0.0.1:3003/#296-augment-hud-floor-drawing) |
| 발 떼는 순간 · `stepOffBlade` | [297-augment-hud-step-off-blade](http://127.0.0.1:3003/#297-augment-hud-step-off-blade) |
| 일제 사격 · `volleyCast` | [298-augment-hud-volley-cast](http://127.0.0.1:3003/#298-augment-hud-volley-cast) |
| 유리 대포의 극치 · `glassCannonApex` | [299-augment-hud-glass-cannon-apex](http://127.0.0.1:3003/#299-augment-hud-glass-cannon-apex) |
| 한 방 승부 · `oneShotDuel` | [300-augment-hud-one-shot-duel](http://127.0.0.1:3003/#300-augment-hud-one-shot-duel) |
| 벼랑 끝 포효 · `brinkRoar` | [301-augment-hud-brink-roar](http://127.0.0.1:3003/#301-augment-hud-brink-roar) |

### 기존 소재 · 자동 발동

| 효과 | 기존 소재 또는 제작 요청 | 활용 방식 |
| --- | --- | --- |
| 수호 성역 · `sanctuary` | `skills/sanctuary.png` | 실루엣 재사용 |
| 검우 · `bladeRain` | `skills/blade-rain.png` | 실루엣 재사용 |
| 중력 우물 · `gravityWell` | `skills/gravity-well.png` | 실루엣 재사용 |
| 집행 원 · `execCircle` | `skills/exec-circle.png` | 실루엣 재사용 |
| 시간 정원 · `timeGarden` | `skills/time-garden.png` | 실루엣 재사용 |
| 전투 깃발 · `warBanner` | `skills/war-banner.png` | 실루엣 재사용 |
| 전방위 칼날 · `bladeRing` | `effects/36-sword-wall-prison.png` | 실루엣 재사용 |
| 검왕의 행진 · `kingsMarch` | `skills/kings-march.png` | 실루엣 재사용 |
| 칼날 비 · `bladeFall` | `effects/31-meteor-sword-fall.png` | 낙하 중인 검 한 프레임 |
| 폭탄광 · `bombMania` | `effects/05-bomb-explosion.png` | 폭발 중심 프레임 |
| 유성 낙하 · `meteorFall` | `effects/42-meteor-rock.png` | 유성 본체 프레임 |
| 파동 발사 · `waveShot` | `effects/crescent.png` | 실루엣 재사용 |
| 도발의 깃발 · `tauntFlag` | `banner-flag.png` | 적을 유인하는 깃발 실루엣 |
| 거울 세계 · `mirrorWorld` | `skills/afterimage.png` | 실루엣 재사용 |
| 차원문 · `portal` | `effects/81-dimensional-portal.png` | 실루엣 재사용 |
| 칼날의 비 · `bladeShards` | `effects/37-giant-sword-shards.png` | 실루엣 재사용 |
| 천벌 · `heavenSmite` | `effects/87-holy-light-sword.png` | 금빛 검을 칼끝이 아래로 향하게 배치 |
| 무한 동결 · `endlessFreeze` | `skills/freeze-wave.png` | 실루엣 재사용 |
| 보스 친구 · `miniBossFriend` | `effects/29-mini-sword-saint.png` | 실루엣 재사용 |
| 도박사의 상자 · `gamblerChest` | `effects/32-gambler-chest.png` | 실루엣 재사용 |
| 적 내분 · `enemyInfighting` | `effects/125-infighting-mark-pixel-redraw.png` | 실루엣 재사용 |
| 거대 돌덩이 소환 · `giantBoulder` | `effects/40-giant-boulder.png` | 실루엣 재사용 |
| 랜덤 박스 중독 · `mysteryBoxAddict` | `effects/44-mystery-box.png` | 실루엣 재사용 |
| 차원 방패 · `dimShield` | `skills/mirror-shield.png` | 차원문 중심색을 써서 거울 방패 계열로 구분 |
| 강아지 산책 · `dogWalk` | `effects/45-dog-walk.png` | 실루엣 재사용 |
| 자판기 소환 · `vendingMachine` | `effects/52-vending-machine.png` | 실루엣 재사용 |
| 유령 선단 · `ghostFleet` | `effects/127-ghost-fleet-pixel-redraw.png` | 실루엣 재사용 |
| 폭탄 배달부 · `bombCourier` | `effects/56-bomb-courier.png` | 실루엣 재사용 |
| 거대 선인장 · `giantCactus` | `effects/47-giant-cactus.png` | 실루엣 재사용 |
| UFO 납치 · `ufoAbduct` | `effects/48-ufo-abduct.png` | 실루엣 재사용 |
| 지렁이 대행진 · `wormMarch` | `effects/49-worm-march.png` | 실루엣 재사용 |
| 해적의 보물지도 · `treasureMap` | `effects/82-treasure-map-mark.png` | 실루엣 재사용 |
| 달의 검 · `moonBlade` | `effects/93-moon-blade-crescent.png` | 실루엣 재사용 |
| 반전 궤도 · `reverseOrbit` | `skills/reverse.png` | 자동 역회전과 테두리 또는 작은 자동 발동 표식 구분 |
| 사거리 무한 찌르기 · `infiniteThrust` | `skills/thrust.png` | 실루엣 재사용 |
| 삼위일체 검 · `trinityBlades` | `synergies/58-synergy-sword-resonance.png` | 세 칼날과 공명 고리 실루엣 |
| 자폭 배럴 · `explosiveBarrel` | `effects/98-explosive-barrel.png` | 실루엣 재사용 |
| 무적의 종 · `invulnBell` | `effects/99-invuln-bell.png` | 실루엣 재사용 |
| 점프대 · `jumpPad` | `effects/100-jump-pad.png` | 도약 발판 그룹의 정지 프레임 |
| 거대화 패드 · `giantPad` | `effects/100-jump-pad.png` | 노란 거대화 발판 그룹의 정지 프레임 |
| 그림자 덫 · `shadowTrap` | `effects/seed-trap.png` | 가시 덫 실루엣의 보라 계열 재색칠 |
| 아군 말뚝 · `allyStake` | `stake.png` | 아군 말뚝 표시색 적용 |
| 랜덤 버프 룰렛 · `buffRoulette` | 기존 미제작 요청 [214-buff-roulette-wheel](http://127.0.0.1:3003/#214-buff-roulette-wheel) | 실루엣 재사용 |
| 운명의 동전 · `fateCoin` | 기존 미제작 요청 [215-fate-coin-flip](http://127.0.0.1:3003/#215-fate-coin-flip) | 동전 앞면의 정지 프레임 |
| 고양이 소환 · `catSpirit` | `effects/41-cat-paw-slam.png` | 할퀴는 고양이 발이 드러나는 프레임 |
| 에너지 드링크 · `energyDrink` | 기존 미제작 요청 [213-energy-drink-can](http://127.0.0.1:3003/#213-energy-drink-can) | 실루엣 재사용 |
| 저주받은 20면체 · `cursedDice` | 기존 미제작 요청 [222-gambler-dice](http://127.0.0.1:3003/#222-gambler-dice) | 기존 요청의 20면체 구성 사용 |
| 포탑의 시대 · `eraOfTurret` | `skills/turret.png` | 실루엣 재사용 |
| 부메랑의 시대 · `eraOfBoomerang` | `skills/boomerang.png` | 실루엣 재사용 |
| 벼락의 시대 · `eraOfSmite` | `skills/smite.png` | 실루엣 재사용 |
| 톱날의 시대 · `eraOfSaw` | `skills/saw-throw.png` | 실루엣 재사용 |
| 서리 갑주 · `frostMail` | `skills/frost-mail.png` | 실루엣 재사용 |
| 혈인 · `bloodSeal` | `skills/blood-seal.png` | 실루엣 재사용 |
| 무풍 지대 · `windlessZone` | `effects/119-deflect-impact-animation.png` | 튕겨 나가는 탄이 읽히는 프레임 |
| 기계식 검 · `clockSaw` | `effects/80-clock-saw.png` | 실루엣 재사용 |
| 사냥감 표식 · `preyMark` | `skills/mark-shot.png` | 실루엣 재사용 |
| 점화 전염 · `igniteSpread` | `skills/ignite.png` | 점화 계열 표시를 공유하고 자동 발동 슬롯에서 구별 |
| 별빛 폭발 · `devourerStar` | `effects/84-magical-girl-star.png` | 별 실루엣만 발췌해 청백색으로 조정 |
| 중력장 · `gravity` | `effects/03-gravity-core.png` | 실루엣 재사용 |
| 뇌신 · `stormLord` | `effects/06-smite-impact.png` | 낙뢰가 분명한 프레임 |
| 피해량 저금통 · `damagePiggyBank` | `effects/89-coin-burst.png` | 수납 금화가 보이는 프레임 |
| 보호막 몰빵 · `shieldDump` | `skills/barrier.png` | 실루엣 재사용 |
| 자동 역회전 · `passiveReverse` | `skills/reverse.png` | 자동 발동 슬롯에서 재사용 |
| 그치지 않는 비 · `endlessRain` | `skills/needle-rain.png` | 실루엣 재사용 |
| 사방 베기 · `allRoundSlash` | `skills/accel.png` | 빠른 검 회전의 전용 아이콘 |
| 부메랑 위성 · `boomerangSatellite` | `skills/boomerang.png` | 작은 위성점 추가 |
| 부메랑 본체 · `boomerangMain` | `skills/boomerang.png` | 본체 검 표시를 추가 |
| 가위바위보 검 · `rpsSword` | `effects/55-rps-weapons.png` | 망치와 대검 중 망치 프레임 사용 |
| 유령 발걸음 · `ghostStep` | `skills/ghost.png` | 실루엣 재사용 |

### 기존 소재 · 조건부 발동과 충전

| 효과 | 기존 소재 또는 제작 요청 | 활용 방식 |
| --- | --- | --- |
| 블랙홀 칼끝 · `blackHoleTip` | `skills/gravity-well.png` | 중력 우물 모티브에 칼끝 표식만 추가 |
| 연쇄 돌입 · `chainRush` | `skills/chain-rush.png` | 실루엣 재사용 |
| 치명의 리듬 · `critRhythmCross` | `skills/cross-scar.png` | 치명 표식으로 자동 검흔과 구분 |
| 연속 치명 · `critStreak` | `synergies/57-synergy-crit.png` | 치명타 효과군 문장 재사용 |
| 드리프트 · `driftSpark` | `effects/114-rail-charge-sparks.png` | 불꽃이 한 곳으로 꺾이는 프레임 |
| 메아리 검술 · `echoArt` | `skills/afterimage.png` | 동일한 동작이 반복되는 잔상 표현 |
| 십자 검흔의 시대 · `eraOfCross` | `skills/cross-scar.png` | 실루엣 재사용 |
| 피할 자리 · `escape` | `skills/retreat-gust.png` | 적을 밀치고 빠지는 방향이 같은 소재 |
| 태풍의 중심 · `eyeOfTyphoon` | `effects/123-blade-tempest-swirl-pixel-redraw.png` | 실루엣 재사용 |
| 빈틈 채우기 · `fillGap` | `skills/barrier.png` | 연속 시전 후 보호막 표시 |
| 작은 서리 · `frostlet` | `effects/frost.png` | 작은 서리 파편 |
| 수호령 · `guardianSpirit` | `effects/111-guardian-orb-core-animation.png` | 수호령이 떠오르는 맥동 프레임 |
| 남겨진 열기 · `heatLeft` | `effects/09-local-flame.png` | 이동 후 남는 작은 불꽃 |
| 벌집 건드리기 · `hornetNest` | `effects/46-hornet-nest.png` | 실루엣 재사용 |
| 생명의 닻 · `lifeAnchor` | `skills/life-anchor.png` | 실루엣 재사용 |
| 마법소녀 변신 · `magicalGirl` | `effects/103-magical-girl-heart.png` | 무적 상태의 고유 하트 투사체 |
| 표식 연속 도약 · `markChainLeap` | `skills/mark-shot.png` | 눈표에 재사용 대기시간 감소 표시 |
| 메테오 스텝 · `meteorStep` | `effects/31-meteor-sword-fall.png` | 발자국 쪽 낙하 소재 |
| 거울 파편 · `mirrorShard` | `effects/glass.png` | 유리 파편이 갈라진 형태 |
| 불굴의 맹세 · `oath` | `skills/oath.png` | 실루엣 재사용 |
| 반동 회전 · `recoilSpin` | `skills/reverse.png` | 반동 발동 시 회전 방향 반전 |
| 공명 종소리 · `resonanceBell` | `resobell.png` | 실루엣 재사용 |
| 음파 공격 · `sonicBlast` | `effects/resonance-ripple-animation.png` | 음파 경계가 가장 또렷한 프레임 |
| 공간 절단 · `spaceSlash` | `effects/126-space-rift-slash-pixel-redraw.png` | 실루엣 재사용 |
| 보복 포화 · `thornCloak` | `skills/thorn-cloak.png` | 실루엣 재사용 |
| 함정 역이용 · `trapReversal` | `effects/107-seed-trap-open-animation.png` | 덫이 열리는 프레임과 짧은 반전 표식 |
| 반격 · `riposte` | `skills/parry-stance.png` | 실루엣 재사용 |
| 직선 궤적 · `straightLunge` | `skills/thrust.png` | 실루엣 재사용 |
| 중심 붕괴 · `collapse` | `effects/03-gravity-core.png` | 한 점으로 모이는 중심 프레임 |
| 급선회 · `sharpTurn` | `skills/reverse.png` | 검 대신 이동 상태 표시를 덧붙임 |
| 검벽의 시대 · `eraOfWall` | `skills/sword-wall.png` | 실루엣 재사용 |
| 방패 위성 · `shieldSatellite` | `effects/92-shield-satellite.png` | 실루엣 재사용 |
| 텔레포트 평타 · `teleportStrike` | `skills/blink.png` | 돌격 계열 시각을 재사용 |
| 위성 투창 · `satelliteThrow` | `skills/boomerang.png` | 돌아오는 위성 검 표시와 투창 표시 |
| 포탑 텔포 · `turretTeleport` | `skills/turret.png` | 포탑에 돌격 표시를 덧붙임 |
| 지뢰 해체반 · `mineDefuser` | `effects/95-defused-mine.png` | 실루엣 재사용 |
| 치명 폭발 · `critBurst` | `effects/15-critical-impact.png` | 치명 섬광 프레임 |
| 수호 구슬 · `orb` | `effects/20-guardian-orb.png` | 실루엣 재사용 |
| 구슬 성좌 · `orbPrism` | `effects/20-guardian-orb.png` | 수호 구슬의 강화와 충전을 같은 슬롯에서 표시 |
| 별무리 사격 · `orbVolley` | `effects/20-guardian-orb.png` | 수호 구슬의 강화와 충전을 같은 슬롯에서 표시 |
| 미니 방패 · `miniShield` | `skills/blade-veil.png` | 보호막 두 칸의 충전 표시와 함께 사용 |
| 수호의 기운 · `guardianAura` | `skills/fortress.png` | 공격 차단 준비를 보호막 실루엣으로 표시 |
| 도깨비불 호위 · `wispEscort` | `effects/83-wisp-escort.png` | 실루엣 재사용 |
| 발도의 시대 · `eraOfIaido` | `skills/iaido.png` | 실루엣 재사용 |

### 기존 소재 · 시너지

| 효과 | 기존 소재 또는 제작 요청 | 활용 방식 |
| --- | --- | --- |
| 장난감 상자 · `toyBox` | 기존 미제작 요청 [217-synergy-toy](http://127.0.0.1:3003/#217-synergy-toy) | 실루엣 재사용 |
| 운명의 주사위 · `fateDice` | 기존 미제작 요청 [216-synergy-gambler](http://127.0.0.1:3003/#216-synergy-gambler) | 실루엣 재사용 |
| 글리치 잔상 · `glitchEcho` | 기존 미제작 요청 [218-synergy-anomaly](http://127.0.0.1:3003/#218-synergy-anomaly) | 잔상 상태는 슬롯 표시로 구분 |
| 현실 글리치 · `realityGlitch` | 기존 미제작 요청 [218-synergy-anomaly](http://127.0.0.1:3003/#218-synergy-anomaly) | 현실 글리치 상태는 슬롯 표시로 구분 |
| 만화 피버 · `cartoonFever` | 기존 미제작 요청 [219-synergy-cartoon](http://127.0.0.1:3003/#219-synergy-cartoon) | 실루엣 재사용 |
| 공명 폭주 · `resonanceOverdrive` | `synergies/58-synergy-sword-resonance.png` | 실루엣 재사용 |
| 빛의 검기 일제 발사 · `resonanceVolley` | `synergies/58-synergy-sword-resonance.png` | 일제 발사는 슬롯 표시로 구분 |
| 총공격 호령 · `summonFrenzy` | `synergies/59-synergy-summoner.png` | 실루엣 재사용 |
| 폭풍의 화신 · `spinOverdrive` | `synergies/60-synergy-spin-maniac.png` | 실루엣 재사용 |
| 거신의 강림 · `titanGiant` | `synergies/62-synergy-titan.png` | 실루엣 재사용 |
| 절대 지배 · `domBind` | `synergies/130-synergy-dominator-pixel-redraw.png` | 실루엣 재사용 |
| 철벽 충전 · `ironCharge` | `synergies/67-synergy-resolve.png` | 실루엣 재사용 |
| 치명 집중 · `critFocus` | `synergies/57-synergy-crit.png` | 실루엣 재사용 |
| 바람 장막 · `windWard` | `synergies/61-synergy-speed-demon.png` | 실루엣 재사용 |
| 생명 파동 · `lifeWave` | `synergies/68-synergy-immortal.png` | 실루엣 재사용 |
| 만화경 모루 · `cartoonAnvil` | `effects/53-anvil-drop.png` | 실루엣 재사용 |
| 도박사 경험치 결정 · `gamblerDrop` | `xp-gem.png` | 실루엣 재사용 |

## 2026-12-04 메모 반영 추가 요청

플레이·Lab 메모에서 등록한 무기·타격 효과·증강 아이콘 7개를 가공하고 게임에 연결했습니다.

| ID | 대상 | 셀·프레임 | 사유 |
| --- | --- | --- | --- |
| [354-lancer-long-spear](http://127.0.0.1:3003/#354-lancer-long-spear) | 창병 손창(무기) | 15×66 · 1 | 손잡이와 창끝을 기존 123px 판정 구간에 맞춤 |
| [355-pendulum-axe](http://127.0.0.1:3003/#355-pendulum-axe) | 진자 휘두르는 도끼(무기) | 32×96 · 1 | Lab 메모 "도끼 만들어야 할 듯", 240° 휘두르기에 회전시킬 무기 |
| [356-clockhand-sword](http://127.0.0.1:3003/#356-clockhand-sword) | 시곗바늘 검(무기) | 24×112 · 1 | Lab 메모 "검 왜 추가 안 됐어", 한 바퀴 베기에 회전시킬 무기 |
| [357-rps-hammer-impact](http://127.0.0.1:3003/#357-rps-hammer-impact) | 가위바위보 검 망치 타격 | 64×64 · 4, 1회 | 메모 "망치 타격감이 없다", 크기·기절·밀치기는 코드에서 강화 |
| [358-augment-hud-golden-age](http://127.0.0.1:3003/#358-augment-hud-golden-age) | 황금의 시대 HUD 아이콘 | 32×32 · 1 | 새 초월 증강 |
| [359-augment-hud-anomaly-devour](http://127.0.0.1:3003/#359-augment-hud-anomaly-devour) | 변칙 포식 HUD 아이콘 | 32×32 · 1 | 새 초월 증강 |
| [360-rps-greatsword-redesign](http://127.0.0.1:3003/#360-rps-greatsword-redesign) | 가위바위보 검 대검(무기) | 32×128 · 1 | 기존 무기 위치의 칼끝과 손잡이에 맞춰 새 대검 표시 |

재사용 판단: 사마귀 낫잡이의 낫은 기존 `effects/sickle.png`를 손 위치에 맞춰 옮겨 해결했고, 둔화 트레일·악단장 환영 연결선·인형 반경은 코드 그리기로 처리해 새 그림이 필요 없습니다.

## 2026-12-05 증강 이펙트 자연스러움 검토

도형만 그리던 증강 판정 영역에 기존 그림을 붙인 뒤(커밋 `3de6ecef`), 실제 크기로 그려 보고 어색한 것을 새 그림으로 등록했습니다. 모두 `미제작`입니다.

| ID | 대상 | 셀·프레임 | 사유 |
| --- | --- | --- | --- |
| [378-turret-teleport-streak](http://127.0.0.1:3003/#378-turret-teleport-streak) | 포탑 텔포 이동 경로 | 128×32 · 4, 1회 | 보라 직사각형 위 별빛 하나라 판정 상자처럼 보임 |
| [379-satellite-throw-impact](http://127.0.0.1:3003/#379-satellite-throw-impact) | 위성 투창 착탄 | 64×64 · 4, 1회 | 치명타 섬광을 빌려 써서 넓은 원 안에 작은 사선 하나 |
| [380-crit-shockwave](http://127.0.0.1:3003/#380-crit-shockwave) | 치명 충격파(쌍검 교차 폭발·끝부분 폭발·사냥개 돌진·후킹 스텝·돌격 핀볼 공용) | 64×64 · 4, 1회 | 접촉용 32×32 섬광을 주변 피해 범위에 키워 씀 |
| [381-blade-resonance-burst](http://127.0.0.1:3003/#381-blade-resonance-burst) | 검의 공명 폭발(받아치기 파동 공용) | 64×64 · 5, 1회 | 튕김 섬광을 키워 써서 울림이 퍼지는 느낌이 없음 |
| [382-jump-landing-impact](http://127.0.0.1:3003/#382-jump-landing-impact) | 착지 충격(점프대 착지·양끝 돌격 출발점) | 64×64 · 4, 1회 | 폭풍 가오리 보스 착지 그림이라 새 날개처럼 보임 |
| [383-reverse-orbit-shockwave](http://127.0.0.1:3003/#383-reverse-orbit-shockwave) | 반전 궤도 충격파 | 64×64 · 4, 1회 | 악단장 북 타격 그림의 색만 바꿔 씀 |
| [384-combo-master-burst](http://127.0.0.1:3003/#384-combo-master-burst) | 콤보 마스터 폭발 | 64×64 · 5, 1회 | 악단장 북 타격 그림을 그대로 빌려 씀 |
| [385-toxic-death-flask](http://127.0.0.1:3003/#385-toxic-death-flask) | 역병 사망 독병 | 16×24 · 1, 정지 | 초록 물약에 보라 필터를 씌워 임시로 씀 |

재사용 판단: 찌르기·돌진·급정지·후퇴 검풍·역회전 반향, 돌진 경로 메아리, 폭탄 폭발 6종, 교점 폭발, 쌍검 교차 X, 바위 충격 6종, 유령 내려찍기, 칼날 폭풍 2종, 스킬 반향 표식은 기존 그림으로 자연스러워 그대로 씁니다.

## 증강 전투 이펙트 제작 대기열 (386~426)

[이미지 제작실](http://127.0.0.1:3003/#386-augment-aftershock-earth-fracture)에서 `증강 이펙트 보강`을 검색하면 새 요청 41종이 표시됩니다. 현재 모두 `미제작`이며, 항목마다 참고 PNG와 발동 조건·셀 크기·프레임 순서를 담은 복사용 프롬프트가 있습니다.

- [지면 파열](http://127.0.0.1:3003/#386-augment-aftershock-earth-fracture) · 여진과 지각 붕괴에 균열과 돌 파편을 공유합니다.
- [체력 저하 감속장](http://127.0.0.1:3003/#391-augment-chrono-field-loop) · 시간 왜곡의 점선 범위 안에 시곗바늘 잔상이 흐릅니다.
- [전진하는 검기](http://127.0.0.1:3003/#403-augment-orbit-blade-wave) · 궤도 검기, 파동 발사, 혼돈의 합주가 쓰는 검기 소재입니다. 파동 발사는 폭 80의 날이 이동하면서 앞날과 닿은 적을 벱니다.
- [별빛 터뜨림](http://127.0.0.1:3003/#412-augment-star-devour-burst) · 피해 숫자로만 보이는 별빛 폭발에 타격 지점을 표시합니다.
- [빛의 궤적](http://127.0.0.1:3003/#452-augment-light-trail-cut) · 검끝이 지나간 바닥의 폭 46 피해 자국과 적중 장면을 등록했습니다.

반경·방향·대기시간 표시는 게임에서 조절합니다. 돌아오는 톱날은 `playerSaw`, 벼락형 증강은 세로 벼락과 `smiteImpact`를 재사용합니다. 피해 숫자만 보이는 발동은 원본 가공 후 서버 이벤트와 렌더러를 연결해야 합니다.

### 공격 판정 참고판

- [전방위 칼날](http://127.0.0.1:3003/#450-augment-blade-ring-annulus) · 안쪽이 빈 고리의 폭과 안팎 적중을 표시합니다.
- [천벌](http://127.0.0.1:3003/#451-augment-heaven-smite-target) · 탐색 거리와 지정된 적 하나에 떨어지는 황금 검을 표시합니다.
- [자폭 버튼](http://127.0.0.1:3003/#424-augment-self-destruct-burst)과 [무결의 역습](http://127.0.0.1:3003/#426-augment-pacifist-counter-impact) · 발동 조건과 기사 중심 반경 900, 최대 35명 판정을 표시합니다.
- 보스 친구의 [부채꼴 참격](http://127.0.0.1:3003/#453-augment-mini-king-slash)과 [발도 돌진](http://127.0.0.1:3003/#454-augment-mini-king-dash) 참고판에 세 가지 검술의 시전 위치와 범위를 표시합니다. 3갈래 검기는 전진하는 검기 소재를 공유합니다.

## 가져온 이미지의 가공·검증 기준

- 원본·실제 사용한 프롬프트를 별도 보존합니다. 웹에서 프롬프트를 수정했다면 수정본도 함께 전달합니다.
- 시트는 원본 해상도에서 같은 셀 크기로 자릅니다. 프레임 순서·기준점·밑동·전체 팔레트가 흔들리지 않는지 확인합니다.
- [픽셀 아트 워크플로](PIXEL_ART_WORKFLOW.md)에 따라 Pixel Art Fixer → 전체 시트 공통 팔레트 최대 16색 → 디더링 없음 → 이진 알파 → 픽셀 단위 마무리를 진행합니다.
- 칼끝·사슬 구멍·나선의 빈 공간·갈라지는 프레임이 실제 크기에서 붙어 보이지 않도록 직접 정리합니다. Fixer 결과와 수작업 완성본은 분리해 보존합니다.
- 애니메이션은 시트와 개별 프레임, 실제 속도 미리보기로 확인합니다. 크기 확대·알파 변화만으로 애니메이션을 대체하지 않습니다.
- 최종 출력은 `frontend/src/assets/pixel/effects/`에 연결했습니다. `effectArt.js`의 소재 등록, `effectAnimation.js`의 프레임 선택과 게임·Lab의 실제 발생 이벤트를 함께 사용합니다.
- 회복·출혈·일반 치명 접촉처럼 새 피드백인 항목은 단순 이미지 교체가 아닙니다. 실제 회복/출혈 발생과 일치시켜 과도한 입자 생성을 제한해야 합니다.
- 적용 시 [이펙트 디자인 규칙](EFFECT_DESIGN.md)을 따르고, `reduced` 모드에서는 안정 프레임을 사용하며 이동·반복 돌격을 줄입니다. 새 일반 상태 고리를 추가하지 않습니다.
- 구현 완료 여부는 실제 게임과 해당 Lab 장면에서 검증한 뒤 기록합니다. 20종 연결 내역과 검증 범위는 [가공 기록](frontend/art-source/effect-image-plan/README.md#게임-연결-기록--2026-11-30)에 기록했습니다.

## 파일 구조

- 본 문서: `EFFECT_IMAGE_PLAN.md`
- 항목별 프롬프트: `frontend/art-source/effect-image-plan/prompts/<ID>.txt`
- 해당 프롬프트에 첨부할 레퍼런스: `frontend/art-source/effect-image-plan/references/<ID>.png`
- 규격·상태·근거·프레임 설명: `frontend/art-source/effect-image-plan/manifest.json`
- 레퍼런스 비교판 재구성: `frontend/art-source/effect-image-plan/prepare_references.py`
- 로컬 웹 도구: `tools/effect-images/` · `node tools/effect-images/server.js`

레퍼런스 PNG는 기존 게임 자산을 정수 배율로 모아 놓은 비교판입니다. 생성 도구로 새 그림을 만든 것이 아닙니다.

## 적 프레임 감사 후속 (601~620, 미제작)

적 70여 종을 5종씩 감사한 결과, 기존 시트로 공격·대기 동작을 표현할 수 없는 항목입니다. 프레임 선택 코드는 `frontend/src/enemyMotion.js`에 있고 원본을 받으면 해당 적 분기에 연결합니다. 그 전까지는 코드 동작(반동·눌림·들어올림)으로 대신합니다.

| ID | 대상 | 규격 |
| --- | --- | --- |
| 601 / 602 | 쌍둥이 수문장 A / B 철퇴 들기·내려찍기 | 60×64 × 2 |
| 603 | 뿌리 구속자 대기 호흡 + 뿌리 박기 | 48×64 × 4 |
| 604 | 바람 부름꾼 시전 | 48×64 × 3 |
| 605 | 잔해 수호자 내려치기 | 48×64 × 3 |
| 606 | 폭풍 새끼새 날갯짓 (프로토타입 참고) | 32×32 × 3 |
| 607 | 발자국 사냥개 물기 충격 (현재 방패 돌진 이펙트 임시 사용) | 48×48 × 4 |
| 608 / 609 | 재조립 해골 뼈 충격파 (현재 덩굴 고리 임시 사용) / 무너짐 | 96×96 × 4 / 52×48 × 3 |
| 610 | 결속 뿌리목 노출 | 48×64 × 2 |
| 611 | 자석 골렘 내려찍기 | 56×36 × 2 |
| 612 | 포자 목자 포자 던지기 | 48×64 × 3 |
| 613 | 성문 원수 철퇴 | 48×64 × 2 |
| 614 | 박격포 소라 걷기 | 48×64 × 2 |
| 615 / 616 | 용광로 포탑 / 이동성채 대포 반동 재제작 (포신 방향 통일) | 36×48 × 4 / 32×44 × 4 |
| 617 | 철로 약탈자 기어가기 | 48×64 × 3 |
| 618 | 종루 검무사 맨손 대기 (평상시 몸체에서 곡도만 지운 직접 편집본) | 48×64 × 1 |
| 619 | 파열 결정 새 결정핵 (140 옛 디자인 대체) | 40×40 × 3 |
| 620 | 진흙 조각가 걷기 | 56×52 × 2 |

같이 정정: 143 장창 파수꾼은 실제 4프레임(24×72), 140 파열 결정 시트는 게임 미사용입니다.

## 2026-12-10 메모 반영 등록

Lab 몬스터 메모에서 나온 요청입니다. 모두 `미제작`이며 원본을 받은 뒤 가공하고 게임에 연결합니다.

| ID | 대상 | 셀 × 프레임 |
| --- | --- | --- |
| 720 | 진자 파수병 칼자국 (현재 렌더 첨부, 하나로 이어진 호) | 192×192 × 4 |
| 721 | 거울 결투가 부채꼴 참격 | 64×64 × 6 |
| 722 | 거울 결투가 발도 돌진 | 64×64 × 4 |
| 723 | 거울 결투가 세 갈래 검기 | 64×64 × 4 |
| 724 | 거울 결투가 걷기 (690의 중간 동작 보강) | 48×64 × 8 |
| 725 | 시계탑 대심판관 걷기 | 80×80 × 6 |
| 726 | 시계탑 대심판관 분침 찌르기 (타격 프레임은 검 없음) | 80×80 × 6 |
| 727 | 시계탑 대심판관 고리 충격파 | 80×80 × 6 |

725~727은 205 몸체의 구도를 유지합니다. 몸 중심은 받은 그림에서 직접 재고, `mapdraw.js`의 대심판관 위치 보정이 그 좌표를 판정 중심에 맞춥니다.

### 불길·풀무 대장장이·뿌리 왕관

모두 `미제작`입니다. 그림만으로 실제 판정 범위가 읽히는 것이 목표입니다([기준](EFFECT_DESIGN.md#최종-목표-범위-도형-없는-공격)).

| ID | 대상 | 셀 × 프레임 |
| --- | --- | --- |
| 728 | 공용 바닥 불길 띠 (불씨 풀무병·고철 굴림꾼) | 192×48 × 8 |
| 729 | 풀무 대장장이 · 불똥 탄 | 40×40 × 4 |
| 730 | 풀무 대장장이 · 망치 내려찍기 | 96×96 × 8 |
| 731 | 풀무 대장장이 · 용암 균열 줄기 | 192×32 × 8 |
| 732 | 풀무 대장장이 · 증기 분출 | 136×120 × 8 |
| 733 | 뿌리 왕관 · 세 갈래 뿌리 파동 | 210×44 × 6 |
| 734 | 뿌리 왕관 · 뿌리 늪 | 112×112 × 6 |
| 735 | 뿌리 왕관 · 씨앗 함정 | 80×80 × 6 |
| 736 | 뿌리 왕관 · 조준 뿌리 길 파열 | 80×80 × 6 |
| 737 | 뿌리 왕관 · 근접 충격파 | 144×144 × 6 |
| 738 | 뿌리 매듭 · 속박 뿌리줄기 | 160×28 × 6 |
| 739 | 뿌리 매듭 · 파괴 포자 폭발 | 112×112 × 6 |
| 740 | 뿌리 매듭 · 재생 | 64×64 × 6 |
| 741 | 뿌리 왕관 · 거머리 알 부화 | 48×48 × 6 |
| 742 | 뿌리 왕관 · 씨앗 탄 | 32×32 × 4 |

- 728은 폭 48~52의 불길용입니다. `forgeFlame`을 쓰는 다른 몬스터에도 바꿔 끼울지는 연결할 때 확인합니다.
- 730은 피해 판정(150ms)이 끝난 뒤에도 식는 프레임이 남아야 하므로, 연결할 때 판정과 별도로 재생합니다. 피해 시간은 늘리지 않습니다.
- 731은 길이가 거리마다 다릅니다(최대 420). 셀을 늘이지 말고 이어 붙인 뒤 끝을 자릅니다.
- 띠 그림(728·731·733·738)은 공격 방향으로 돌려 쓰므로 위아래가 없는 구도로 요청했습니다.
