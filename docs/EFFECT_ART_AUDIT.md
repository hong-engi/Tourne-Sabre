# 증강 이펙트 그림 점검 (2026-12-04)

분류: [A] 이상한 이미지 / [B] 도형만 / [C] 효과 없음. 탐색 에이전트가 코드만 읽고 낸 결과라 줄 번호가 조금 어긋나거나 오판이 섞였을 수 있습니다.

## 묶음 1 (#1~100)
#44 aftershock 「여진」 [B] — 여진 두 번이 노란 반투명 원 하나로만 퍼짐. 땅이 갈라지는 그림 없이 캔버스 원만 그림(주석에도 "Plain translucent yellow disc"). frontend/src/mapdraw.js:3044
#57 quake 「지각 붕괴」 [B] — 충격파가 hit.shockwave로 와서 흰 원 테두리(12→122px)만 그려짐. 충격파 그림이 없음. backend/src/game/enemies.js:2819 → frontend/src/mapdraw.js:3027
#66 corpseBomb 「시체 폭발」 [B] — 폭발이 burst:'corpse'로 와서 보라색 테두리 원(RINGS.corpse, 반지름 90)만 그려짐. 실제 피해 반경은 120이라 원이 더 작음. bombExplosion 그림은 쓰지 않음. backend/src/game/enemies.js:1115, frontend/src/mapdraw.js:3049
#88 chainReaction 「연쇄 폭발」 [B] — corpseBomb와 같음. 보라 원(반지름 90)만 그려지고 실제 반경은 130. 연쇄로 터져도 폭발 그림이 없음. backend/src/game/enemies.js:1103, frontend/src/mapdraw.js:3049
#68 blinkStrike 「착지 충격」 [B] — 도착 지점 충격파가 burst:'blinkStrike'로 와서 하늘색 원(RINGS, 150)만 그려짐. 충격파·착지 그림 없음(돌격 자체는 blinkRift 그림을 씀). backend/src/game/enemies.js:3213, frontend/src/mapdraw.js:3049
#96 shardMail 「파편 갑주」 [B] — 보호막이 터질 때 원 하나와 캔버스 삼각형 6개만 그려짐. 파편 그림이 없음(giantSwordShards 그림 있음). frontend/src/skillZoneFx.js:971
#93 gravity 「중력장」 [B] — 중력장이 연한 파란 원 테두리만 그려짐. gravityCore 그림이 이미 있는데 쓰지 않음. 1초마다 주는 피해도 일반 타격 효과로만 보임. frontend/src/mapdraw.js:157
#75 chrono 「시간 왜곡」 [B] — 감속장이 보라색 점선 원만 그려짐. 시간 왜곡 그림이 없음. frontend/src/mapdraw.js:145
#85 stormLord 「뇌신」 [B] — "벼락을 떨어뜨린다"는 설명과 달리 플레이어에서 적까지 가로로 220ms 지그재그 선과 작은 smiteImpact만 나옴. 위에서 떨어지는 벼락이 아님(smite 쪽에는 세로 벼락 그림 있음). backend/src/game/enemies.js:1801, frontend/src/mapdraw.js:3063
#89 stormMath 「폭풍의 계산」 [B] — stormLord와 같음. 벼락 5개가 적중 지점에서 나가는 가로 번개 선으로만 그려짐. backend/src/game/enemies.js:2731
#11 overkill 「과잉 살상」 [A] — 초과 피해 나눔에 lightning 플래그를 붙여 번개 선과 smiteImpact로 보임. 「연쇄 번개」와 구분이 안 되고 설명과도 맞지 않음. backend/src/game/enemies.js:1088
#71 critChain 「치명 연쇄」 [A] — 치명타 피해가 튀는 효과가 lightning 플래그로 번개 선으로 그려짐. 번개 증강처럼 보임. backend/src/game/enemies.js:961
#56 tempest 「태풍」 [C] — '회전 가속' 때 적을 끌어당기고 무적이 되지만 끌어당김 효과는 그려지지 않음(소용돌이·흡인 그림 없음). bladeTempest 그림은 다른 증강에만 쓰임. backend/src/game/skillEngine.js:448, backend/src/game/enemies.js:1757
검토 100개 중 문제 13개

## 묶음 2 (#101~200)
#121 voidSlash 「궤도 검기」 [B] — 검기가 흰 직선 2줄과 반투명 띠로만 그려짐. 같은 분기의 spaceSlash는 spaceRiftSlash 아트를 쓰지만 voidSlash는 건너뜀 (frontend/src/skillZoneFx.js:629)
#131 flexBlade 「유연한 검신」 [C] — 휘어진 검의 추가 피해에 shard/lightning 플래그가 없어 다른 적에게 피해 숫자만 뜨고 휘어짐·연결 연출이 없음 (backend/src/game/enemies.js:2799, frontend/src/frameUpdater.js:91)
#148 bladeRing 「전방위 칼날」 [B] — 이 증강의 tag 'bladeRing'은 링과 canvas 다각형 검 6개만 그림. 아트(moonBlade)는 달의 검(tag moon)에만 쓰임 (skillZoneFx.js:879-894, gameRules.js:197)
#164 soulFlame 「영혼의 불꽃」 [B] — 날아가는 불꽃이 shard fx(하늘색 얇은 선과 4px 사각점)로만 그려지고 불꽃 아트·색이 없음 (skillEngine.js:2568, mapdraw.js:3069)
#170 corpseFrost 「시체 빙결」 [B] — 얼음 장판이 하늘색 원과 눈송이 선으로만 그려지고 얼음 아트가 없음(경미) (skillZoneFx.js:787)
#171 preyMark 「사냥감 표식」 [B] — 표식이 노란 원과 십자 눈금으로만 그려짐. 표식용 아트(staggerMark/magnetMark 등)가 있지만 쓰지 않음(경미) (mapdraw.js:2688)
#174 recycleShot 「재활용 탄환」 [A] — 처치한 적의 투사체를 되쏘는 탄이 kind 'guardianOrb'라 다른 증강의 수호 구슬 아트로 그려짐 (skillEngine.js:2584, mapdraw.js:2078)
#189 collapse 「중심 붕괴」 [B] — 적을 모은 뒤 터지는 폭발이 burst 'corpse'(보라 링 하나, RINGS.corpse)뿐이고 폭발 아트가 없음 (skillEngine.js:2707, mapdraw.js RINGS 정의 ~3048)
검토 100개 중 문제 18개

## 묶음 3 (#201~300)
#234 tauntFlag 「도발의 깃발」 [A] — 깃발 데코이가 깃발이 아니라 칼을 든 청색 유령 기사(drawSpectralKnight, flag일 때 sword 옵션)로 그려짐. warBannerWave나 bannerFlag 계열 아트가 있음 (mapdraw.js:1491-1492, 백엔드 skillEngine.js:908)
#299 resonanceBell 「공명 종소리」 [A] — 종소리 연출이 burst:'crit'로 나가서 플레이어 자리에 240px bombExplosion(폭발) 아트가 뜸 (skillEngine.js:3123 → mapdraw.js:3009)
#255 mirrorGiant 「거울 세계의 검」 [B] — '거대 검이 나타나 벰'이 사각형 채우기와 대각선 2개뿐이고 검 아트가 없음 (skillZoneFx.js:629-633)
#232 waveShot 「파동 발사」 [B] — 맵 끝까지 가는 검기 파동이 캔버스 호 3개뿐. crescentAnimation 아트는 있지만 쓰지 않음 (skillZoneFx.js:615-621)
#241 bladeFall 「칼날 비」 [B] — 떨어지는 작은 검이 캔버스 다각형 sword()와 원으로만 그려짐. FALL_ART의 meteorSword를 쓰지 않음 (skillZoneFx.js:939-942)
#264 heavenSmite 「천벌」 [B] — '황금 검이 떨어짐'인데 검은 없고 세로선과 smiteImpact만 보임. holyLightSword 아트가 있음 (skillZoneFx.js:928-933)
#223 gravityFlip 「중력 반전」 [B] — 끌어모으기·날려보내기가 동심원 호만으로 표현되고 gravityCore 같은 아트가 없음 (skillZoneFx.js:901-907)
#231 bombMania 「폭탄광」 [B] — 1.5초 설치 대기 동안 폭탄 스프라이트 없이 충전 링만 보이고, 폭발 때만 bombExplosion이 나옴 (skillZoneFx.js:491-493, warnArt 없음)
#261 nukeChain 「핵폭발 연쇄」 [B] — 폭발이 burst:'corpse'라 반지름 90px로 고정된 보라색 얇은 링만 보이고, 1.3배씩 커지는 연쇄 크기도 반영되지 않음. 폭발 아트 없음 (enemies.js:3094 → mapdraw.js:3050)
#281 selfDestruct 「자폭 버튼」 [B] — 화면 전체 400% 자폭이 corpse 링(90px 보라 원) 하나와 피해 숫자뿐이고 폭발 아트가 없음 (skillEngine.js:3083 → mapdraw.js:3050)
#206 shotBurst 「투사체 폭발」 [B] — '그 자리에서 폭발'이 폭발 없이 shard 플래그의 가는 선(투사체 위치→적)으로만 보임 (skillEngine.js:2385 → mapdraw.js:3070)
#205 miniShield 「미니 방패」 [B] — 도는 작은 방패가 파란 타원 도형뿐. shieldSatellite·spaceDefenseShield 아트가 있음 (defenseFx.js:40-41)
#265 doomRoulette 「파멸의 룰렛」 [C] — 화면 전체 무작위 피해가 shock 플래그로만 나가고 클라이언트는 hit.shock를 처리하지 않아 룰렛·충격 연출 없이 피해 숫자만 뜸 (skillEngine.js:2848, frameUpdater.js:91-103)
#277 pacifistCounter 「무결의 역습」 [C] — 화면 전체 250% 피해에 발동 연출이 없음. shock 플래그뿐이라 피해 숫자만 보임 (skillEngine.js:3072)
#222 timeStop 「시간 정지」 [C] — 2초 정지 범위와 발동 표시가 없음(sk.stopUntil만 있고 존·이펙트 없음). 적이 멈추는 모습으로만 알 수 있음 (skillEngine.js:925)
#242 soulBond 「영혼 결속」 [C] — 영혼 연결선이 그려지지 않음. 공유 피해가 날 때만 lightning(번개선과 smiteImpact)이 잠깐 보임 (skillEngine.js:964, 2058)
검토 100개 중 문제 24개

## 묶음 4 (#301~400)
#350 bombCourier 등 정상 항목은 빼고, 문제 있는 것만 적었습니다. 코드는 바꾸지 않았습니다.

#320대~400 배치 결과 (#301~#400)
#303 fireworkBlade 등은 정상이라 생략.

#363 critJackpot 「크리티컬 잭팟」 [A] — 잭팟이 터지면 burst:'crit'가 나가고, 이게 fxArt.crit에 연결돼 240px 폭탄 폭발(bombExplosion)로 그려짐. 코인 이펙트(coinBurst)가 있는데 쓰지 않음 (backend/src/game/batch18.js:278, frontend/src/mapdraw.js:3007)
#347 bowlingBall 「볼링공 변신」 [A] — '쇠공'으로 변신했는데 거대 돌덩이 스프라이트(giantBoulder)를 그대로 다시 써서 돌로 보임 (frontend/src/mapdraw.js:1111)
#351 scarecrowParty 「허수아비 파티」 [A] — 허수아비가 일반 미끼와 똑같이 파란 홀로그램 기사(drawSpectralKnight)로 그려져 허수아비로 안 보임 (frontend/src/mapdraw.js:1491)
#319 gemcutter 「보석 세공사」 [A] — 황금 보석이 orb.kind='elite'로 바뀌어 일반 정예 드롭과 같은 xp-crown 스프라이트로 그려짐. 따로 구분되는 그림이 없음 (backend/src/game/batch17.js:239, frontend/src/mapdraw.js:444)
#313 xpBomb 「경험치 폭탄」 [B] — 결정이 터지는 폭발에 전용 분기가 없어, 마지막 기본 분기에서 원 1개와 방사선 8줄만 그림 (frontend/src/skillZoneFx.js:1027)
#332 elementalist 「원소 술사」 [B] — 불·얼음·번개·바람 오라 4종이 색만 다른 기본 원과 선으로 그려짐. 원소 이펙트 아트가 없음 (backend/src/game/batch17.js:39, frontend/src/skillZoneFx.js:1027)
#355 dragonBreath 「드래곤 브레스」 [B] — 화염 브레스가 주황 부채꼴 두 겹과 호(arc)뿐. flames()나 불꽃 아트를 쓰지 않음 (frontend/src/skillZoneFx.js:681)
#345 dimShield 「차원 방패」 [B] — 방패는 팔각형 선만, 막은 투사체가 적에게 떨어지는 장면(dimBlast)은 원과 눈금 8개뿐. 투사체 아트가 없음 (frontend/src/skillZoneFx.js:891)
#305 clockHands 「시계바늘」 [B] — 쏘는 검기가 직선 1개와 눈금으로만 그려짐. 검기 아트가 없음 (frontend/src/skillZoneFx.js:635)
#357 iceSlide 「투명 미끄럼틀」 [B] — 얼음 미끄럼틀이 원 테두리와 화살표 모양(chevron) 선뿐. 얼음 바닥 아트가 없음 (frontend/src/skillZoneFx.js:920)
#309 aoeAbsorb 「광역 흡수」 [C] — 흡수 연출은 있지만, 다음 검 적중 때 터지는 200% 폭발 존은 클라이언트가 `continue`로 건너뜀. 폭발이 그려지지 않음 (frontend/src/mapdraw.js:1321, backend/src/game/skillEngine.js:2103)
#343 mirrorGuard 「거울 방패」 [C] — 거울 조각 3개를 그리는 곳이 없음. 반사 때 만드는 존도 tag가 없고 power 0이라 전송에서 걸러짐. deflect 스파크만 남음 (backend/src/game/skillEngine.js:3003)
#315 mirrorRoom 「거울 방」 [C] — 5초 동안 맵 테두리가 거울이 되는데, 프런트에 테두리 표시가 전혀 없음 (backend/src/game/skillEngine.js:3304)
#311 gravityToy 「중력 장난감」 [C] — 2초 동안 맵 전체 중력이 쏠리는데 방향이나 발동을 알려 주는 표시가 없음 (backend/src/game/skillEngine.js:3300)
#337 teleportStrike 「텔레포트 평타」 [C] — 위치 보정(playerCorrections)만 하고 순간이동 이펙트가 없음. blinkRift 아트가 있는데 쓰지 않음 (backend/src/game/enemies.js:2659)
#307 anchorHook 「생명의 닻 낚시」 [C] — 적을 닻 자리로 즉시 옮기기만 하고 끌어오는 갈고리나 줄 연출이 없음 (backend/src/game/skillEngine.js:3226)
검토 100개 중 문제 19개

## 묶음 5 (#401~500)
#407 contactCounterBlade 「충돌 반사 검」 [C] — '빠르게 3번 베기'인데 damageEnemy만 하고 베기 이펙트가 없음, 피해 숫자만 뜸 (batch20.js:123)
#442 campfire 「모닥불」 [B] — 아트 없이 장작 선 2개와 절차 생성 불꽃만 그려짐 (skillZoneFx.js:209)
#444 allyStake 「아군 말뚝」 [B] — 말뚝이 갈색 삼각형 도형뿐, 스프라이트 없음 (skillZoneFx.js:226)
#445 floorDrawing 「바닥 그림」 [C] — 발동 폭발은 그려지지만, 플레이어가 그린 닫힌 궤적은 표시되지 않음 (batch22.js:233)
#446 shadowTrap 「그림자 덫」 [B] — 덫이 보라색 원과 삼각형 가시 도형뿐, 아트 없음 (skillZoneFx.js:199)
#448 zoneDetonate 「장판 폭파」 [C] — 장판이 사라질 때 폭발한다는데 damageEnemy만 하고 폭발 이펙트가 없음 (batch22.js:359)
#473 ringMiniGame 「미니 게임」 [A] — '빛나는 고리'(tag miniRing)를 jumpPad 아트 group 1(노란 거대화 패드)로 그림. 거대화 패드와 똑같이 보임 (skillZoneFx.js:188-191)
#477 miniMe 「미니 나」 [C] — '따라다니는 작은 분신'인데 반대편에 작은 검(sk-miniMe-0)만 추가되고 분신 기사는 그려지지 않음 (frontend/src/skills.js:980)
#490 scratchTicket 「즉석 복권」 [B] — 돌 투사체(kind scratchStone)가 PROJECTILE_ART에 없어 단색 원으로 그려지고, 충격파(scratchWave)도 범용 고리+선 (batch29.js:31,37, mapdraw.js:2065)
#496 wildCardSpell 「조커 주문」 [B] — 폭발(jokerSpell/jokerBlast)이 범용 고리+선만 (batch29.js:151,166)
검토 100개 중 문제 29개

## 묶음 6 (#501~600)
#537 titanSteps 「거인의 발걸음」 [A] — 플레이어 충격파에 문지기 보스의 내려찍기 이펙트(gatekeeperSlam)를 그대로 재사용함 (skillZoneFx.js:262)
#510 risingFervor 「기세 축적」 [B] — 25중첩 기세 폭발이 아트 없이 범용 원+8방향 선으로만 그려짐 (skillZoneFx.js:1033-1040)
#536 doomReserve 「파국 예약」 [B] — 200% 지연 폭발(doom 구역)이 범용 원+8선, 폭발 아트 없음 (batch32.js:63, skillZoneFx.js:1033)
#549 cannonCorpse 「포탄 시체」 [B] — 시체가 날아가는 경로(line, tag corpseShell)가 시체나 투사체 아트 없이 일반 선으로 그려짐. 착탄 폭발은 bombExplosion으로 정상 (batch33.js:122)
#559 wallLaunch 「날아가는 벽」 [B] — 원형 검벽(prison)에서 발동하면 boom 'swordWall'(tag wallLaunch)이 draw에서 false를 받아 일반 원으로 그려짐 (skillEngine.js:1341, skillZoneFx.js:380)
#579 xW02 「완벽한 박자」 [B] — 받아치기 반격의 150% 주변 피해(skill parryStance)를 렌더러가 지원하지 않아 일반 원만 보임 (skillEngine.js:1910)
#584 xR02 「회수 명령」 [B] — 포탑 귀환 경로를 turret line 분기로 그려 포탑 아트 없이 캔버스 검 모양만 보임 (skillEngine.js:1177, skillZoneFx.js:591)
#589 xD04 「가짜의 최후」 [B] — 인형 폭발이 캔버스 링과 삼각형 조각뿐이고 폭발 아트가 없음 (skillEngine.js:1143, skillZoneFx.js:855)
#521 perfectFinale 「완벽한 피날레」 [C] — '일섬' 피해인데 베기 연출 없이 damageEnemy(crit)만 호출해 치명타 숫자만 뜸 (batch30.js:60)
#553 executionerEye 「처형인의 눈」 [C] — 표식(execMarkUntil)을 서버가 클라이언트로 보내지 않아 표식이 전혀 보이지 않음 (batch33.js:133, enemies.js:3265 직렬화에 없음)
#591 xF02 「방벽 파편」 [C] — 파편 연출 없이 가까운 적 4명에게 바로 피해만 줌(shard 플래그 없음) (skillEngine.js:1038)
#593 xF04 「재점화」 [C] — '불꽃이 터져'인데 폭발 구역 없이 바로 피해만 주고 일반 타격 표시뿐 (skillEngine.js:2166)
#556 colossusDescent 「거신 강림」 [C] — 짓밟기 충격 연출 없이 바로 피해와 밀쳐내기만 함 (batch33.js:162)
검토 100개 중 문제 25개

## 묶음 7 (#601~700)
#613 turretBlast 「검 포탑 자폭」 [B] — skill='turret' 원이 skillZoneFx 마지막 else로 빠져 원 테두리와 방사선 8줄만 그림, 폭발 아트(bombExplosion) 안 씀 (skillEngine.js:595, skillZoneFx.js:~1026)
#614 turretSlam 「포탑 강화」 [B] — 포탑 내려찍기도 위와 같은 범용 원과 방사선, 내려찍기 아트 없음 (skillEngine.js:~621)
#615 turretLink 「포탑 연계」 [B] — '전기'인데 turret 선 분기가 캔버스 검 도형 날리기로 그려져 전기 줄기로 안 보임 (skillEngine.js:~631, skillZoneFx.js:591)
#619 boomerangSplit 「부메랑 분열」 [A] — 플레이어 파편에 후반 보스 적 투사체 스프라이트 glassShot(assets/pixel/effects/glass.png)를 씀 (skillZoneFx.js:965)
#625 wallBank 「검벽 반사 강화」 [B] — 모은 투사체 발사가 swordWall/bank 원인데 swordWall은 prison 외 false라 날아가는 범용 원만 보임 (skillEngine.js:1377, skillZoneFx.js:380)
#627 parryDash 「받아치기 이동」 [C] — 돌진이 playerCorrections 순간 보정과 직접 damageEnemy뿐, 돌진 궤적·베기 없음 (skillEngine.js:1934)
#631 earthSplitIaido 「대지 가르기 발도」 [B] — 3초 '불길'(iaido/scorch 선)이 일반 선 분기로 빠져 청록 베기 선으로 그려짐, 불꽃 없음 (skillBook.js:~624, skillZoneFx.js:~669)
#635 blinkPinball 「돌격 핀볼」 [C] — 적마다 타격 그림은 뜨지만 기사는 끝에만 이동해 적 사이를 튀는 순간이동이 안 보임 (skillEngine.js:2980)
#651 barrierReflector 「방벽 반사판」 [C] — 반사 피해가 flags.shock로만 가는데 클라이언트가 shock를 그리지 않아 일반 피격 숫자만 뜸 (skillEngine.js:3251, frameUpdater.js:91)
#659 reverseWindBlade 「사방 검풍」 [B] — 네 방향 검풍이 범용 선, 바람·검기 아트 없음 (skillEngine.js:525, batch31.js:55)
#663 decoySwap 「인형 스왑」 [C] — 위치 교환이 순간 보정뿐, 교체 이펙트 없음 (batch22.js batch22Swap)
#694 carvedX 「새겨진 X」 [C] — X 표식(carvedMark)이 클라이언트로 안 가 안 보임 (skillEngine.js:~1722)
#700 embeddedNeedles 「박힌 바늘」 [C] — 박힌 바늘이 서버 전용 키(SERVER_KEYS)라 안 그려지고, 뽑을 때 추가 피해에도 연출 없음 (batch24.js:5, :152)
참고: skillEngine.js가 검토 중에도 바뀌고 있어 줄 번호가 몇 줄 어긋날 수 있음. 공통 원인은 skillZoneFx.js:379-380에서 SUPPORTED에 없는 skill(giant, accel, twinBlade, swordWall bank, 대부분의 boom 이름)이 범용 hazardShape로 빠지는 것.
검토 100개 중 문제 33개

## 묶음 8 (#701~800)
#721 sawReturn 「돌아오는 톱날」 [B] — 돌아오는 톱날이 sawThrow 'line' 존이라 line 분기의 기본 else(정적인 베기 선)로만 그려지고 playerSaw 아트가 없음. 톱날이 날아오는 모습이 보이지 않음 (batch25.js:163, skillZoneFx.js:668)
#735 parryPayback 「되갚음」 [B] — 되돌려주는 충격이 boom(skill='parryStance', tag parryPayback)인데 SUPPORTED·BOOM_ART 어디에도 없어 hazardShape 원만 그려짐 (batch26.js:187, skillZoneFx.js:379)
#798 houndDash 「사냥개 돌진」 [C] — 대상마다 타격 그림은 뜨지만 돌진 궤적 없이 끝에서 순간이동만 함 (batch33.js:56-64)
#768 mountainSplitter 「산을 쪼개는 자」 [A] — '지나간 자리가 갈라짐'(지면 균열)인데 SLASH_LINES로 처리되어 초승달 검기가 선을 따라 날아가는 모양으로 그려짐 (skillZoneFx.js:263, 282)
#773 emergencyBrake 「급제동」 [A] — 충격파에 폭탄 폭발 스프라이트(bombExplosion)를 hue-rotate로 파랗게 바꿔 씀. 충격파보다 파란 폭탄 폭발로 보임(경미) (skillZoneFx.js:260)
#784 flashSlash 「섬광 일섬」 [C] — 0.5초 뒤 250% '일섬'이 damageEnemy 직접 호출이라 존이나 이펙트 없이 피해 숫자만 뜸 (batch31.js:163)
#706 threadBind 「실 꿰기」 [C] — 묶인 적 목록(sk.thread)이 서버에만 있어 실 연결이 그려지지 않고, 피해 전달도 숫자만 뜸 (batch25.js:75-98)
#709 russianNeedles 「러시안 바늘비」 [C] — 특수 바늘(×2, 기절)에 붙는 russianSpecial 플래그를 클라이언트가 쓰지 않아 일반 바늘과 구분되지 않음 (batch29.js:50)
#739 wallPinStun 「벽면 충격」 [C] — 벽이나 맵 경계 충돌 피해가 damageEnemy 직접 호출이라 충돌 이펙트가 없음(경미) (batch26.js:211)
참고: 기절·혼란(stakePin, dizzyVortex, smiteStun, iaidoTimeSlow 등)은 클라이언트에 적 상태 표시 자체가 없음. 개별 증강이 아니라 공통 문제라 목록에서는 뺐음.
검토 100개 중 문제 18개

## 묶음 9 (#801~884)
#834 doom 「지연된 파국」 [B] — '큰 폭발 175%'가 일반 폭발 분기의 원 1개와 방사선 8개뿐이고 bombExplosion 같은 폭발 아트가 없음 (skillEngine.js:2753, skillZoneFx.js:1027)
#836 thornCloak 「보복 포화」 [B] — 포물선으로 던지는 칼날이 캔버스 선 두 줄(십자)과 착지 링뿐이고 검 스프라이트가 없음 (mapdraw.js:1388)
#846 turretWell 「포탑 중력장」 [B] — 끝 폭발 110%(tag wellEnd)가 일반 분기의 원과 선만 그려지고 폭발 아트가 없음 (중력장 본체는 gravityCore로 정상) (skillZoneFx.js:711, 1027)
#850 gravityWell 「중력 우물」 [B] — 위와 같음. 끝 폭발(wellEnd)이 원과 선뿐 (skillZoneFx.js:1027)
#860 rainbowKing 「일곱 빛의 검왕」 [B] — 77타 '뭔가 터집니다' 노바가 무지개색 원 1개와 선 8개뿐이고 터지는 아트가 없음 (skillEngine.js:2186, skillZoneFx.js:1029)
#867 chaosConcert 「혼돈의 합주」 [B] — 6방향 검풍이 waveShot과 같은 호 3개와 옅은 사각형뿐이고 검기 아트가 없음 (skillZoneFx.js:615)
#827 escape 「피할 자리」 [C] — 체력 35% 아래에서 밀어내기와 둔화를 서버에서 직접 적용만 하고 존·이펙트를 보내지 않아 충격파가 안 보임 (skillEngine.js:2030)
#865 devourerStar 「별빛 폭발」 [C] — 2초마다 '별빛 터뜨림'을 damageEnemy로 바로 적용(flags aug:'star', lightning·shard 플래그 없음). 피해 숫자 말고는 별빛·폭발이 전혀 그려지지 않음 (skillEngine.js:1572, frameUpdater.js:97)
참고: stormTrail 「폭풍의 궤적」은 설명은 '검풍'인데 일부러 단순 바닥 패치로 그림(주석 명시, skillZoneFx.js:805). 의도한 것이라 문제에서 뺌.
검토 100개 중 문제 19개