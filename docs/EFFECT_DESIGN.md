# Effect Design Guidelines

Rules for designing and implementing combat, status, and hazard visual effects in ArcBlade.

## 1. No Generic Border Auras / Outline Rings

- **Do not** add circular border auras or outline rings around players or enemies for status effects (poison, burn, bleed, slow, etc.), minor buffs, or generic hit feedback.
- Repeated rings around characters clutter the arena, obscure hitboxes, and make real defensive/spatial cues harder to read.
- **When rings are allowed**: only when the ring communicates an actual **spatial boundary, protection barrier, or timing/area mechanic** — such as an active shield bubble, parry/invulnerability window, or a ground hazard / skill zone boundary.

## 2. Express Statuses Through the Body & Particles

- **Lasting player states** (피의 연료, 점화, 중독, 은신, 유체화, 보스 버프) use one look: a **neon rim + bloom that follows the sprite silhouette** in the state's color (`NEON_TONES` / `neonBody` in `mapdraw.js`), and blade buffs use a colored neon glow on the current blade only. Do not use small pixel-art flames or bubbles for these; show one body glow at a time.
- Prefer **sprite tinting** (`ctx.filter`) and **localized particles** (rising poison bubbles, embers, droplets, sparks) directly over or around the affected character instead of drawing a ring around them.
- Keep particle counts small and lifetimes short so enemy telegraphs, projectiles, and blade arcs stay clearly readable in crowded waves.

## 3. Readability & Reduced Motion

- Draw ground effects and enemy warnings (zones, cones, lines, arrows) as smooth vector shapes at screen resolution. Do not rasterize them to a pixel grid (the former `pixelGround` step was removed). Pixel-art sprites and sheets stay pixel art. Use the actual attack dimensions when drawing the range.
- Render combat labels, damage numbers, and UI text at display resolution. Draw these after compositing the pixel effects.
- Respect the `reduced` motion flag: keep the status tint or static indicator clear while disabling rapid pulsing or drifting particle loops.

## 4. Telegraphs, Active Attacks, Colors & Blasts

### 최종 목표: 범위 도형 없는 공격

모든 공격은 최종적으로 **범위 도형을 따로 그리지 않고 이펙트 그림만으로 판정 범위가 읽히게** 한다. 새 그림은 실제 판정과 같은 모양과 크기로 만든다. 판정이 꽉 찬 원이면 가운데가 빈 고리를 쓰지 않고, 그림이 범위를 벗어나거나 안쪽을 비워 두지 않는다. 아래 도형 규칙은 그림이 이 기준을 채우기 전까지 적용한다.

### 전투 표시 도형

적 공격의 **예고는 점선 외곽선**, 피해 판정이 유지되는 **활성 범위는 실선 외곽선**으로 그린다. 예고와 활성 범위에는 같은 도형을 사용하고, 범위의 위치와 크기는 각 단계의 실제 공격 판정에 맞춘다. 한 번만 피해를 주는 공격은 발동 순간에 충격 효과를 표시하고 예고를 걷는다.

적의 등장 위치는 공통 소환 실루엣으로 표시한다. 포위 웨이브나 적이 부르는 증원에도 같은 연출을 쓴다.

| 동작 | 도형 | 표시 기준 |
| --- | --- | --- |
| 돌진 | 속이 빈 넓은 2D 화살표, 점선 외곽선 | 몸통과 화살촉이 이어진 닫힌 도형을 그린다. 화살표 끝은 돌진 도착점을 가리킨다. 준비 동작 동안만 표시하고 돌진이 시작되는 즉시 지운다. 돌격병의 `arrowPath`를 재사용한다. |
| 원형 광역 피해·폭발 | 원 | 폭발이나 장판의 중심을 기준으로 피해 반경에 외곽선을 그린다. 폭발 순간에는 해당 범위에 섬광이나 충격파를 준다. |
| 부채꼴 공격 | 부채꼴 | 시전 위치에서 시작해 실제 방향, 사거리, 각도를 표시한다. |
| 직선 범위 공격·빔 | 길쭉한 사각형 | 직선 판정의 시작점, 끝점, 폭을 나타낸다. |
| 고리형 피해 | 안쪽과 바깥쪽 경계가 있는 고리 | 피해가 있는 띠의 안팎을 그린다. 통과할 수 있는 틈은 실제 각도만큼 비워 둔다. |
| 투사체 | 움직이는 투사체 스프라이트 또는 탄체 | 화면에서 현재 위치와 진행 방향이 읽히게 그린다. 충돌 지점에 광역 피해가 생기면 별도로 피해 범위 도형을 사용한다. |
| 피해 없는 연결·이동 | 옅은 연결선, 이동할 때만 밝아지는 효과 | 가면 미끼꾼의 바꿔치기는 굵은 네온 보라색 효과를 출발 개체에서 도착 개체로 한 방향으로 흘려보내고 도착 스프라이트에 닿는 순간을 보여 준다. 플레이어 위치에는 조준 사각형을 찍지 않는다. |

### 색상과 폭발 연출

- **적 공격 색상**: 기본 공격 및 예고는 가급적 **붉은색 계열**을 사용한다. 특수 속성이나 고유 기믹(독, 냉기, 화염, 바람, 함정, 공명 등)이 있는 공격은 구분을 위해 다른 색을 사용할 수 있다.
- **유저 이펙트 색상**: 플레이어의 스킬·검기·방어·충격파 등은 비교적 **하얀 계열의 푸른색**(밝은 아이스 블루 / 시안 화이트)을 사용한다.
- **치명타**: 모든 검에서 밝은 노란색(`#fff04a`)을 쓴다. 종루의 검의 황금색(`#d9a441`)보다 밝게 유지해 구분한다.
- **폭발 이펙트 (Blasts / Explosions)**: 폭발 계열 공격이나 기믹은 가급적 **폭탄병(`bomber`)의 폭발 이펙트**(`blasts` 충격파/섬광)와 비슷한 연출로 통일한다.
- **보스 처치 보상 연출 (미적용 제안)**: 보스 처치 위치에서 보상 빛이 한 번 솟는 효과를 검토한다(움직임 감소 설정에서는 정적인 보상 빛 표시).

### 검별 대표색

검의 피격 이펙트와 새 연출은 이 색을 바탕으로 디자인한다. 전투 연출 색은 `swordSkinArt.js`의 `swordSkinEffects`, 피격 섬광은 같은 표의 `hit`과 `bladeHitFx.js`에 있다. `hit`이 없는 검은 공용 흰 섬광을 쓴다.

| 검 | 대표색 | 피격 이펙트 |
| --- | --- | --- |
| 기본 사브르 | 하늘색 / 흰색 | 공용 흰 섬광 |
| 종루의 검 | 검정 / 황금색 | 검은 섬광과 끊어진 황금 호 두 겹이 퍼지는 종 울림 |
| 심홍 패왕검 | 진홍 / 분홍 | 진홍 사선 섬광과 바깥으로 흩어지는 분홍 꽃잎 세 장 |
| 성운 일식검 | 남보라 / 연보라 | 열린 초승달 호와 크림색 별 반짝임 |
| 만화경 프리즘검 | 보라 / 밝은 자주 | 삼각 수정 조각 세 개가 튀고, 조각 색은 적중마다 무지개 순서로 바뀐다 |
| 흑요석 지옥검 | 검정 / 빨강 | 검은 섬광과 그 위로 뻗는 붉은 균열 두 줄 |
| 황금 서약검 | 금색 / 크림색 | 위가 평평하고 아래가 뾰족한 금빛 방패 섬광 |

종 울림의 호는 1절의 고리 금지에서 예외다. 닫힌 원으로 만들지 않고 접촉 지점에서 0.27초 안에 사라지게 한다.

## 5. Player-Attached Effects Follow the Drawn Knight

- 플레이어에 붙어 다니는 이펙트(오라, 링, 보호막, 시전자 추적 장판 등)는 **서버 스냅샷 좌표가 아니라 화면에 그려지는 기사 위치**에 그린다. 내 기사는 클라이언트 예측 위치(`me.pos`), 다른 플레이어는 보간된 위치(`renderPlayers`)를 쓴다. 서버 좌표에 그리면 스냅샷 사이에 멈췄다가 한 박자 늦게 따라와 기사와 어긋난다.
- 판정(피해, 둔화, 보호막 수치)은 계속 서버가 정한다. 클라이언트는 **그리는 위치만** 바꾼다.
- 시전자를 따라다니는 장판은 서버 `skillZones` 행에 `follow` 표시를 보내고, `mapdraw.js`의 `drawSkillZones`가 `followAnchor`로 위치를 덮어쓴다. 새 추적 장판(`follow:true`)을 만들면 이 경로를 그대로 타므로 따로 처리할 필요가 없다. 다른 경로로 그리는 부착 이펙트를 추가할 때도 같은 원칙을 따른다.

## 6. Vertical Strikes, Lightning & Pillars

- **위에서 내리꽂는 벼락·빛기둥·낙하 창 이펙트는 화면 안에서 위쪽 끝이 잘려 보이면 안 된다.** 고정 높이에 스프라이트나 선을 한 번만 그려 공중에서 뚝 끊기는 연출을 금지한다.
- **낙하 물체형**(성광의 창 `healBeamSmite`, 천벌 `heavenSmite` 등): 화면 상단 밖(`y < 0`)에서 출발해 타깃 지점까지 **매우 빠르게(약 60~90ms)** 수직 낙하해 꽂히는 애니메이션으로 처리하고, 필요하면 뒤쪽 궤적도 화면 상단 밖까지 이어 준다.
- **벼락·빛기둥형**(기본 낙뢰 `smite`, 뇌전 장부 `thunderLedger`, 슬롯머신 번개 `slotMachine`, 태양 기둥 `synSolarPillar` 등): 화면 상단 밖에서 타깃까지 매우 빠르게(약 50~60ms) 내리꽂히는 진입 애니메이션(클리핑 또는 선단 확장)을 적용하되, 유지되는 동안에도 상단 줄기·기둥을 화면 상단 밖까지 이어서 윗끝이 노출되지 않게 한다.
- `reduced` 모션 설정에서는 급격한 낙하 이동을 생략하고 착탄 스파크 또는 정적 기둥만 깔끔하게 표시한다.
