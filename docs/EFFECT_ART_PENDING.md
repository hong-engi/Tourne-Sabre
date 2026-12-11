# 비-스프라이트 증강 이펙트 목록 (Pending)

> 기준일: 2026-12-09
> 대상: 스프라이트 시트(`paintFx` / `paintProcessedEffect` / `paintArt`) 대신 캔버스 2D 도형으로 직접 그리는 현역 증강 이펙트

---

## 1) 열심히 그린 것 (커스텀 다중 도형·애니메이션 캔버스 드로잉)

- **프리즘 부메랑 (`prismBoomerang`)** — `frontend/src/mapdraw.js:2080-2110` (`paintPrismBoomerang`): 회전하는 3중 호(`arc`), 8각 별 다각형, 사각형+다이아몬드 테두리, 지그재그 번개선을 겹쳐 그림.
- **광역 흡수 (`aoeAbsorb`)** — `frontend/src/mapdraw.js:603-648` (`drawAoeAbsorb`, `drawAoeRelease`): 소용돌이 그라데이션 구체 + 꺾인 연결선 + 도착 링, 해방 시 방사형 10각 폭발 가시(일부 구간 `bombExplosion` 스프라이트와 혼용).
- **사방 검풍 (`reverseWindBlade`)** — `frontend/src/skillZoneFx.js:1430-1450` (`windBlade` → `windBladeRaw`): 이동 궤적을 따라 3겹 초승달 검풍(`windBladeCrescent`)과 잔상(`wake`)을 픽셀 그리드에 직접 그림.
- **질풍 발도 (`comboIaidoDash`)** — `frontend/src/skillZoneFx.js:572-598` (`iaido` → `iaidoLine`): 날카로운 양면 쐐기 다각형 + 중심선 + 비산하는 사각 파편 5개를 캔버스로 그림. *(일반 `iaido` 중 `sheath`/`horizonCut`/`iaidoBlink` 태그만 스프라이트 사용)*
- **십자 검흔의 시대 (`eraOfCross`)** — `frontend/src/skillZoneFx.js:364-385` (`eraOfCross`는 `plain`, 실제 `crossScar` 궤적은 `crossScarLine`): 시드 기반 베지어 붓터치 다각형 + 교차 빗금 선을 그림.
- **차원 방패 (`dimShield`)** — `frontend/src/skillZoneFx.js:925-936` (`dimShield` / `dimMirror` → `dimShieldCircle`): 확장 원 + 8방 눈금(`dimShield`), 또는 회전하는 반투명 팔각형 방패(`dimMirror`).
- **차원문 (`portal`)** — `frontend/src/skillZoneFx.js:949-956` (`portal` → `portalCircle`): 외곽선 원 + 회전하는 3중 호 + 중심 구체. *(상위 `portalGate` 태그일 때만 `dimensionalPortal` 스프라이트 사용)*
- **칼날 비 (`bladeFall`)** — `frontend/src/skillZoneFx.js:997-1002` (`bladeFallCircle`): 떨어지는 다각형 검(`sword()`) + 착지 링.
- **칼날의 비 (`bladeShards`)** — `frontend/src/skillZoneFx.js:1047-1057` (`shardCircle`): 확장 원 + 회전하며 퍼지는 삼각형 파편 6개.
- **폭주 기관차 (`runawayTrain`)** — `frontend/src/skillZoneFx.js:1526-1540` (`trainShield` → `bowWave`): 전방 충격파 호 2겹 + 좌우 방사형 그라데이션 연기 + 5줄 속도선.
- **디스코 볼 (`discoBall`)** — `frontend/src/skillZoneFx.js:415-423` (`discoLine`): 시간에 따라 색조(`hue`)가 회전하는 광선 + 등간격 반짝임 점 3개.
- **레이저 포인터 (`laserPointer`)** — `frontend/src/skillZoneFx.js:408-413` (`laserLine`): 외곽 글로우 직선 + 코어 직선 + 끝점 발광 원.
- **보호막 계열 증강 (`slamBastion` 대지 보호막, `exhaustDullShots` 무뎌진 탄환 등)** — `frontend/src/shieldFx.js:41-103` (`drawShieldBubble`, `drawShieldShatter`): 10각 회전 픽셀 래스터 보호막 링 + 디더링 채우기 + 파손 시 중력 낙하 파편/불꽃.
- **유체화·잔상 관련 증강** — `frontend/src/ghostTrailFx.js:29-113` (`quadraticCurveTo` 3px 픽셀 리본), `frontend/src/reverseAfterimage.js:9-70` (`reverse` 부채꼴 잔상 + 12개 회전 검 실루엣).
- **상태이상(화상·중독·출혈·동결·속박·기절 등) 부여 증강 전반** — `frontend/src/debuffFx.js:34-375`: 15종 커스텀 벡터 글리프(`GLYPHS`), 3중 혀 불꽃(`drawBodyFlames`), 몸을 감싸는 덩굴(`rootFront`)·얼음 결정 다각형(`frozenFront`).

---

## 2) 그냥 도형식 장판 / 단순 도형 (원, 링, 사각형, 직선, 타원)

### A. 전용 도형식 장판·투사체·오브젝트가 있는 증강
- **원소 술사 (`elementalist`)** — `frontend/src/skillZoneFx.js:2334-2337`: `elementalistFire` / `Vine` / `Bolt` / `Frost` 모두 `generic` (`ringBurstDraw`: 원 + 8개 직선), 번개 연쇄(`batch17.js:45`)는 `lightning` 지그재그 선.
- **거울 세계의 검 (`mirrorGiant`)** — `frontend/src/skillZoneFx.js:465-476` (`spaceLine(q,f,false)`): 반투명 사각형 채우기 + 가로선 1개 + 대각선 1개.
- **거울 방패 (`mirrorGuard`)** — `frontend/src/skillZoneFx.js:766-779` (`mirrorGuardShards`): `art421` 스프라이트가 있으나 외곽에 단순 링(`arc`)을 함께 그림.
- **시계바늘 (`clockHands`)** — `frontend/src/skillZoneFx.js:478-482` (`clockHandsLine`): 굵은 직선 1개 + 수직 눈금 선 4개.
- **미니 방패 (`miniShield`)** — `frontend/src/defenseFx.js:32-45` (`drawMiniShields`): 회전하는 파란색 `ctx.ellipse` 타원 도형.
- **수호의 기운 (`guardianAura`) / 유리 대포의 극치 (`glassCannonApex`)** — `frontend/src/defenseFx.js:47-53` (`drawWardRing`): 캐릭터 주위 점선 원(`arc` + `setLineDash`) 1개.
- **폭풍의 궤적 (`stormTrail`)** — `frontend/src/skillZoneFx.js:811-815` (`stormTrailCircle`): 단순 반투명 원판(`groundDisk`).
- **중심 붕괴 (`collapse`)** — `backend/src/game/skillEngine.js:3853` → `frontend/src/mapdraw.js:5080-5082`: `burst: 'corpse'` (`RINGS.corpse`: 반지름 90px 보라색 원 테두리 1개).
- **포탑 관문 (초월) (`turretGate`)** — `frontend/src/mapdraw.js:670-680` (`drawTurretGate`): 2개의 수축/확장 원 + 점선 연결선 1개.
- **기사와 포탑 (`turretBond`)** — `frontend/src/mapdraw.js:2189-2216`: 점선 연결선 + 원 + 쿨다운 호.
- **잔상 오류 (`codeEcho`) / 오류 복제 (`glitchClone`) / 프레임 스킵 (`frameSkip`)** — `frontend/src/skillZoneFx.js:2331`: 모두 `synAnomalyGlitch` (`generic`: 원 + 8개 직선) 사용.
- **시간을 가르는 자 (`timeSplitter`) / 스킬 궤적 저장 (`skillEchoMark`)** — `frontend/src/skillZoneFx.js:2396,2408`: `echoThrust` / `echoBoomerang` / `echoDash`는 `plain` (단순 외곽선 도형), `echoReverse`는 `instantDisc` (단순 원반+링).
- **즉석 복권 (`scratchTicket`) 돌팔매** — `backend/src/game/batch29.js:39` → `frontend/src/mapdraw.js:3283-3290`: `kind: 'scratchStone'`이 `PROJECTILE_ART`에 없어 단순 원형 점(`circle`)으로 그려짐.
- **십자 검흔의 시대 (`eraOfCross`) 예고·장판** — `frontend/src/skillZoneFx.js:2083`: `eraOfCross` look 자체가 `plain` (단순 외곽선 도형).

### B. `ringBurst` (단순 원 + 8방 직선) 장판을 그대로 쓰는 증강들
`frontend/src/skillZoneFx.js:335-353, 1893` (`ringBurstDraw`) 호출:
- **피의 연료 계열**: `bloodFuelBloodBoil` (끓어오르는 피), `bloodFuelCrimsonLord` (선혈의 화신), `bloodFuelCrimsonBlades` (선혈 검진)
- **인형 소환 계열**: `comboDecoyBlink` (잔영 인형 돌격), `decoyFireworks` (불꽃 인형), `decoyMarchingGolem` (거대 인형 골렘), `decoyVortexDoll` (인형 소용돌이)
- **유체화 계열**: `ghostPhantomLord` (망령 군주), `ghostHauntMark` (빙의 표식)
- **회복 계열**: `healImmortalDawn` (불멸의 여명), `healVitalGrowth` (생명의 뿌리), `healRadiantBlades` (성광 검진), `healCleansingPulse` (정화의 파동), `healSanctuaryTrail` (치유의 화단), `healEternalSpring` (영원한 생명의 샘)
- **탈진 계열**: `exhaustMiasmaAura` (권태의 안개), `exhaustCurseDomain` (영원한 탈진의 영역), `exhaustWideWave` (넓어지는 탈진)
- **점화 계열**: `ignitePyreExecute` (화장터), `igniteSolarBlade` (태양의 검), `igniteSupernova` (초신성 연소)
- **내려찍기·검벽·거대 검·회전 가속 계열**: `comboSlamIgnite` (화산 분출), `slamShatterWave` (지진 쇄도), `wallResonancePulse` (공명 검벽), `giantSeismicHits` (거신의 진동), `accelPhantomOrbit` (잔상 궤도)
- **검막 계열**: `veilRetaliateWave` (검막 반발), `veilRazorAura` (칼날 장막), `veilOrbitBlades` (호위 검막)
- **바늘비 계열**: `needleSplinter` (파편 바늘)

### C. 단순 번개선(`lightning`) · 파편선(`shard`)으로만 표시되는 증강들
- **지그재그 번개선 (`lightning`)** — `frontend/src/mapdraw.js:5094-5103` (6선분 지그재그 선 + `smiteImpact`):
  - `lightning` (연쇄 번개), `stormLord` (뇌신), `staticCharge` (정전기 축적), `rainbowKing` (일곱 빛의 검왕), `eraOfSmite` (천벌의 시대 보조 포크), `slotMachine` (슬롯머신 번개 심볼), `thunderLedger` (`batch33.js:162` 폭풍 타격 경로)
- **직선+4×4 사각점 (`shard`)** — `frontend/src/mapdraw.js:5107-5111`:
  - `shards` (반짝이는 파편), `healReflect` (회복 반사)

---

## 참고 (은퇴 증강 / 시너지 전용)
- **은퇴(`RETIRED`)된 비-스프라이트 증강**: `xpBomb` (경험치 폭탄, `generic`), `magnetLeap` (자력 도약, `windPath` 직선), `deadlyReflect` (치명적 반사, `drawBetray` 커스텀 드로잉), `decoyBackfire` (분신 역이용, `lightning` 선).
- **시너지 전용 비-스프라이트 장판**: `synCritWave`, `synResonance`, `synSummonPulse`, `synDemoEcho`, `synDemoMega`, `synDomPulse`, `synResolveWave`, `synLifeWave` (모두 `plain` 계열), `synToyBox`, `synAnomalyGlitch`, `synCartoon` (`generic`).

---

## 연출 보강 후보 (2026-12-04 감사 통합)
기존 시트 재사용 원칙(`PENDING.md`)에 맞춰, 별도 도형 목록 외에 시인성·구분감 보강 여지가 남은 항목들:
- **플래그·시트 재사용 혼동**: `overkill`(과잉 살상)·`critChain`(치명 연쇄)의 `lightning` 선 재사용, `titanSteps`(거인의 발걸음)의 `gatekeeperSlam` 재사용, `emergencyBrake`(급제동)의 파란 `bombExplosion` 재사용, `stone`/`crystal`/`iceSlide` 등.
- **시각 연출 누락/약함**: `flexBlade`(유연한 검신 휨 호), `executionerEye`(처형인의 눈)·`carvedX`(새겨진 X)·`embeddedNeedles`(박힌 바늘)·`threadBind`(실 꿰기)의 적 표식·연결선, `perfectFinale`·`colossusDescent`·`flashSlash`·`parryDash`·`blinkPinball`·`houndDash`·`devourerStar` 등의 전용 타격/궤적 연출.
