# ArcBlade (Tourne-Sabre) 남은 일 — 2026-12-11 정리

Duet 클라우드 작업이 크레딧 소진으로 멈춤. 아래는 끝나지 않은 일 전부. 다음 세션은 AGENTS.md/CLAUDE.md 먼저 읽을 것.
기준: release = 14461fba (v0.8.5). main에는 그 뒤 커밋들이 미배포로 쌓여 있음.

## 1. 증강 밸런스 — 지금 상태 (2026-12-12, 이 절이 최신)
"pending.md에서 하던 걸 이어서 진행하자"는 이 절부터. 아래 부록의 "증강 밸런스 이어서" 노트는 옛 기록.

#### 이어서 하는 법
1. `AGENTS.md` → `tools/augment-audit/AUGMENT_HANDOFF.md` → `tools/augment-audit/NERF_DRAFT.md`의 "적용 기록"을 읽는다. 점수 기준은 `tools/augment-audit/RUBRIC.md`.
2. 아래 "사용자 답 대기" 5개를 사용자에게 다시 묻고, 답대로 넣는다.
3. 21~29번을 10장 단위로 보여 주고 카드마다 적용·보류·다른 수치를 받는다(사용자가 고른 방식).
4. 그다음 AUGMENT_HANDOFF "사용자가 정할 것" 2~7번(불가침은 이미 결정됨)과, 목표의 1.2~1.6배인 나머지 센 카드, 약한 카드 125장으로 넘어간다.

#### 작업 규칙(이번 작업에서 정한 것)
- 사용자가 확인한 수치만 게임에 넣는다. main에만 푸시, release는 "배포해줘" 때만.
- 설명의 숫자는 vals와 별개로 직접 적혀 있다. 수치를 바꾸면 description도 같이 고친다.
- 바꿀 때마다 `frontend/VERSION_HISTORY.md` `## 미출시`에 `[패치]` 한 줄.
- 점수를 바꾸면 `audit/NN.json`의 power·reason을 고치고 `check.js --fix`, `summary.js`. 증강 수가 바뀌어 `build.js`가 배치를 다시 나눴으면 audit 행을 id 기준으로 새 배치에 옮긴 뒤 check.js를 돌린다(그냥 --fix하면 밀린 카드가 지워진다).
- 점수 셀 때 확인된 사실: 스킬 쿨은 지속이 끝난 뒤부터 돈다(주기 = 지속 + 쿨, 회전 가속 16초), 검 한 바퀴 2초, 검 적중 초당 약 1.6회, 전체 적중 약 3회 가정.

#### 반영됨
- 1~10번(6afed59): 거인화·저축된 마나·스피드런·거상 초안대로, 거꾸로 조작 피해 1.5배(쿨감 30% 유지), 팽이 1.4배, 정밀 찌르기 쿨감 10%, 야바위 부메랑(쿨감 7.5% 유지). 검들의 합창은 그대로(추가 검 3자루 선행 조건).
- 11~20번(d9e2220, 88cb44a): 부메랑 떼 3개·사이 60°, 생명의 뿌리 회복당 2.5%·상한 20%(설명도 사용자 문구), 치명의 리듬 십자참 확정 치명 삭제, 암시장 꾸러미 2개. 중력장·가시 갑옷·벌어진 상처는 그대로.

#### 사용자 답 대기(제안과 함께 물어봄)
1. 모아 찍기 `chargedSlam`(skillBook.js): "1.5배로" → 반경·피해 둘 다인지. 둘 다면 약 24점.
2. 모아 베기 `iaidoCharge`(skillBook.js) 개편: 사용자 요청은 범위(폭) 줄이고 길이 늘리고 피해 2배. 제안 길이 1.5배·폭 0.6배. 피해 2배면 약 30점(골드 목표 15), 1.5배면 약 15점. 지금 lenScale이 어디에 쓰이는지 코드 확인 필요.
3. 태엽 `mainspring` → 이름 "태엽 감기"로 리워크: 최대 스택 없음, 지속 연장 없이 다음 가속의 회전만(제안 바퀴당 +20%, 쿨 직후 사용 시 4~5개, 약 25점), 이펙트 필요(제안: 감긴 수만큼 손잡이 쪽 태엽이 돌고 가속 때 풀림). 코드: `frontend/src/skills.js` accelSpin(약 461줄), 캐스트 시 연장(약 696줄), 바퀴마다 감기(약 1221줄). 이펙트는 docs/EFFECT_DESIGN.md를 따르고 화면 확인은 사용자에게.
4. 불가침 `untouchable`(gameRules.js): 자수정으로 올리고 최대 체력 계수 추가. 제안 +10%(약 30점). vals에 hpScale을 넣고 gameRules.js의 `hpScale:` 곱(약 1418줄)에 `scale('untouchable','hpScale')` 추가. 초안의 contactTaken 0.4안은 폐기.
5. 생명의 뿌리 `healVitalGrowth`: 최대 체력 증가가 원래 코드에 없다(`skillCasting.js` 약 798줄은 스택만 세고, 피해는 `skillCombatHooks.js` 약 198줄만 적용, hpmax는 클라 stats에서 옴). 구현할지. 구현하면 약 25점, 지금 약 17점.
- 점수 경고(사용자에게 알림): 부메랑 떼 약 35점(자수정 상한 30, 부메랑마다 피해 −45% 제안), 치명의 리듬 약 13점(하한 22).

#### 남은 것
- 21~29번(NERF_DRAFT 표의 수치 그대로 제시): 일곱 빛의 검왕, 고무고무 팔, 광역 흡수, 보스 변신, 받아치기 프로, 유리 대포의 극치, 치명타 로또, 무한 포탑 군단, 천 갈래 검흔.
- 재채점 필요: 스킬 밸런스 변경(fd26bd7, 찌르기 쿨 2초·1.5배 등)으로 찌르기·부메랑·십자참·쌍검 관련 증강. 새 증강 `lootArsenal`(초월) 미채점.
- 나머지 906장도 옛 가정(회전 1.1초, 적중 3~6회/초, 지속 뺀 쿨)으로 셌을 수 있다.

## 2. 스킬·주문 밸런스 (fd26bd7, main, 미배포)
- 기준: 한계 비중(스킬을 넣어 늘어난 딜의 몫), `node tools/stats/wave-share.js --seeds 64 --dmg 0.4`(Lv.10 웨이브). 목표 0.25~0.35. frontend/node_modules가 있어야 돈다.
- 반영함: 부메랑 쿨 2.5→3초·검 피해 2→1.7배(0.41→0.32), 십자참 쿨 3.5→4.5초·줄마다 110→90%(0.42→0.34), 쌍검 쿨 5→3초(0.17→0.27), 찌르기 쿨 1.5→2초·검 피해 1.7→1.5배(0.18→0.11, 64시드), 받아치기 쿨 9→7초·원거리 투사체 반사(0.11), 검벽 쿨 16→8초·적별 0.4초 쿨(0.13), 모든 스킬·주문 쿨타임 시전/지속 종료 후 시작 통일 및 서버-클라 동기화 오류 수정. 스킬 설명, VERSION_HISTORY `## 미출시`, docs/AUGMENT.md 스킬 표, tools/augment-audit/RUBRIC.md 비중 표 갱신.
- 그대로 둠: 발도 0.38(사용자 확인 후 유지), 피의 연료 0.08 및 주문 전부(흡혈 15% 유지, 4스킬 킷에서 점화 0.10·피의 연료 0.08·돌진 0.02, 유틸 주문은 딜로 못 잼). 쌍검 지속 4초안은 만검 무도(지속 4초)를 무의미하게 해서 버림.
- 지금 비중: 역회전 .29 거대 .28 가속 .30 찌르기 .11 쌍검 .27 포탑 .25 부메랑 .32 내려찍기 .31 십자참 .33 바늘비 .14 발도 .38 톱날 .18 받아치기 .11 검벽 .13.
- 남은 일:
  1. 찌르기·부메랑·십자참·쌍검에 딸린 증강 재채점(RUBRIC 참고, 증강 밸런스 작업과 같이).
  2. 찌르기 관련 증강(정밀 찌르기 등) 조정 여부는 사용자 확인 대기.
  3. 배포는 사용자가 "배포"라고 할 때.

## 3. 찌르기
쿨 2초·검 피해 1.5배로 확정·반영(64시드 한계 비중 0.11). 관련 증강(정밀 찌르기 등) 같이 조정할지 사용자 방향 확인 대기.

## 4. 이름 ArcBlade로 바꾸고 배포
끝남(main에 있음, 미배포):
- 743e40b: 로비 제목 ARCBLADE, 탭·manifest 이름, DPS 로그 파일 이름, README·docs·AGENTS.md·에이전트/스킬 설명을 ArcBlade로.
- eddcee0 (v0.8.6): localStorage 키·이벤트 이름·패키지 이름 tourne-sabre → arcblade. `frontend/src/storageMigration.js`가 index.js 첫 import로 돌며 옛 `tourne-sabre*` 키를 `arcblade*`로 옮김(세이브 보존). VERSION_HISTORY를 `## v0.8.6`으로 정리하고 version:sync 완료. 그 뒤 main에 올라온 커밋의 버전 줄은 `## 미출시`에 따로 쌓임.
- 일부러 안 바꾼 것: Render 서비스·주소(tourne-sabre-sg.onrender.com), render.yaml 서비스 이름, Atlas DB tourne_sabre, GitHub 저장소 이름, 맥 경로 ~/git/Tourne-Sabre, 로컬 도구 id(.agents hooks·sidecar, TOURNE_SIM_* 환경변수). 바꾸려면 Render·GitHub 설정 변경과 데이터 이전이 필요해 사용자 결정 필요.
남은 것: 배포만. 클라우드엔 Chrome이 없어 deploy.js의 로비 점검이 실패하고, Chrome 설치는 막힘. release 직접 푸시는 DEPLOY.md가 금지. → 맥에서 `cd ~/git/Tourne-Sabre && git pull && node scripts/deploy.js` (배포 전 `## 미출시`에 줄이 있으면 DEPLOY.md 체크리스트 2~4단계로 버전 먼저 정리). 배포 후 로비 제목이 ARCBLADE로 보이는지, 옛 세이브(코인·성흔·닉네임)가 남아 있는지 확인.

## 5. UI
- 성흔(운명의 성운) 원/선: 픽셀 그림 버리고 그냥 원/선을 그리기로 결정. 미완료.
- (완료: 초기화 버튼 위치, 설정 재화 숨김, 빈 곳 탭 = Esc)

## 6. 전리품 무기 (c067d2b6)
드롭 35%·25초 공전·공격력 40%·최대 4개. 초월 증강 "전리품 무기고"는 확정 드롭 + 80%.
정예 24종 중 전용 무기 그림이 없던 나머지 20종(1165~1184) Web UI 등록 완료(`--check` 통과, `미제작`). 로컬 브라우저(`http://localhost:3000`) 동작·콘솔 무오류 확인 완료.

## 7. 이펙트/보스 (`60f3ae58`)
고철 굴림꾼 자국(용암 균열), 중력장(고해상 링+흐린 나선), 위협도3 보스 다시 그리기 1058~1060 등록. 맥에서 생성 필요.
규칙: 큰 이펙트는 고해상도 유지. 새 이펙트는 기존 시트 재사용 또는 WebUI 등록.
- 플레이어 화상 (`bellows` 메모 / `ENEMY_NOTES.json`): 완료 — `debuffFx.js` `drawBodyFlames`를 양어깨 큰 불꽃 2개에서 망토 끝·어깨 외곽에 밀착된 비대칭 작은 픽셀 불꽃 4슬롯+불티로 교체(`검별 피격 이펙트`는 `v0.8.0.1` 완료).
- 보스 6종 미제작 본체/부위 스프라이트 및 플레이테스트 폴백 수치: [ENEMIES.md §7](docs/ENEMIES.md#7-남은-과제)로 통합.

## 8. 도감 몬스터 툴팁 — 몬스터는 끝남
문구 59곳(6950ff9)과 버그 8곳 코드(368fcae) main에 반영. 자세한 상태와 다음 할 일은 아래 "도감 몬스터 툴팁 전수조사 현재 상태".

## 9. 스프라이트 생성 (맥: scripts/gemini-batch.sh --account 1,2,3 --only <ids>)
미제작 9장: `1058~1060`(위협도 3 선봉 돌격장), `1117~1121`(주문 아이콘 5종: ignite·exhaust·bladeVeil·decoy·bloodFuel), `1122-charger-side-walk`(돌격수 3/4 측면 걷기).
이미 연결된 `969~1064` 중 재요청 필요 9장(`SPRITE_ANIMATION_AUDIT.md` 2026-12-12 절 참고): `1055`, `1056`, `997`, `1052`, `1053`, `1051`, `1062`, `1013`, `1012`.
시범 성흔 아이콘 `1123~1124`는 원본 수령 상태(사각 채움·UI 적용 별도 확인 필요).

## 10. 배포 (보류 — 미진행 항목 정리 후 진행)
위 반영 후 frontend-build → push main → (사용자 "배포" 시) 맥에서 node scripts/deploy.js (release 직접 푸시 금지, DEPLOY.md 체크리스트) → node scripts/deploy.js --verify.

#### 나중에 배포 준비할 때 실행할 절차
- 먼저 읽을 것: `AGENTS.md`, `docs/DEPLOY.md`, `docs/DEVELOPMENT.md`의 "게임 버전 판정과 갱신", `PENDING.md`의 4·5·8·10번.
- 할 일:
  1. `main`에 쌓인 미출시 항목과 워킹 트리 상태 확인 후, 사용자가 직접 확인할 화면 목록 짧게 정리(로비 제목 ARCBLADE·옛 세이브 보존, 성흔 매끄러운 선·원 굵기, 도감 몬스터 수정 4건, 전리품 무기/돌격수 등).
  2. `node scripts/run-logged.js frontend-build` 실행해 빌드 이상 유무 확인.
  3. 사용자가 버전 번호와 배포("배포해줘")를 확정하면 `DEPLOY.md` 체크리스트대로 `frontend/VERSION_HISTORY.md` 정리 → `npm run version:sync --prefix frontend` → `push-main` → `node scripts/deploy.js` 및 `--verify` 진행.
- 제약:
  - 사용자가 명시적으로 "배포해줘"라고 하기 전에는 `release` 갱신이나 `deploy.js` 배포를 실행하지 않는다.
  - 브라우저 확인은 사용자가 직접 하므로 에이전트가 브라우저를 띄우지 않는다.

---
# 부록: 작업별 원본 노트 (각 스레드가 남긴 그대로)

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmE3uEbxeSNSHzxaWcVL4BLSj/)
# 도감 몬스터 툴팁 전수조사 (2026-12-11)
- Codex text: frontend/src/enemyNames.js (ENEMY_SUMMARY, BOSS_PATTERNS, VARIANTS). Pushed main 6950ff9. Not deployed.
- Fixed: 30 summaries, 26 boss pattern descs, 3 variants (big, rift, shield). Version line added under 미출시 [리비전].
- Frontend build NOT run: frontend/node_modules missing in cloud; installing needs user's yes. Syntax checked by importing the module with node.
- Kept text, flagged as suspected code bugs (user to decide): root:true flag never read (속박 does nothing: gardener, bogroot, sapling, rootBinder, rootcrown path); smith sparks unblockable though text/branch say swattable; herald speeds x10 during signal (text says slows); clockJudge ring gap aims at player not field center; rootcrown knots give no damage reduction; gateMarshal gate falls away from player; chick windBrood flag unused; valveKnight vent tuning unused; lancer held-spear damage dead.
- Next: skills/spells/augments codex audit if user asks ("우선은 몬스터").

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmE7jLyEYs3mWXvc4vRbf3wwp/)
# Tourne Sabre 게임 좋게 만들기 (2026-12-11)
Clone: /home/claude/tourne-sabre (origin/main 137942a). Repo rules: AGENTS.md — no browser/test runs unless user asks; frontend change needs `node scripts/run-logged.js frontend-build`; no unrequested hint text; ask when unclear. docs/FUN_DIRECTION.md is marked 보류 (held) — F-items need user's word.
Frontend has no node_modules; npm ci needs user's yes (project-listed install). Asked 2026-12-11.

## Done (uncommitted, patch saved: /mnt/project-files/tourne-sabre/run-currency-fix.patch)
Bug: result screen never showed earned currency (formatRunShards read run.runShards, client never set it).
Fix: server player:kill acks {runWallet} for non-dps; map.kill uses emitWithAck when socket live; canvas endRun stores res.runWallet on scene.result; App formatRunShards shows 결정/인장/정수.
TODO before push: frontend build, VERSION_HISTORY 미출시 line "[패치] 판이 끝난 화면에 이번 판에서 얻은 결정·인장·정수가 표시됩니다."

## Ranked list given to user
1 bug above; 2 result recap (takenBySource exists in playLog summary, not sent; per-source dealt dmg not tracked); 3 F02 parry spitter shots (enemyCombat.js:1498 sturdy); 4 F03 boss vuln (armor>1) cooldown cut; 5 F09③ first skill dedicated augment; 6 fusion partner badge (hint-text rule → ask).
Note: batch19/20/32 augments clear sturdy shots (only skip unblockable) — maybe intended, not touched.
2026-12-11 06:53 user: gunner normal shots must stay unblockable by basic sword. Item 3 (F02) dropped. Source was docs/FUN_DIRECTION.md:70-71 (held Gemini proposal). Don't change anything else until user picks.
2026-12-11 06:56 pushed 7afabc1: FUN_DIRECTION F02 replaced with user's rule; ENEMIES.md 공통 규칙 bullet added. Currency fix still uncommitted.
2026-12-11 07:07 pushed: 1e7fde7 currency fix, 27ca445 run recap (progression.damageSync tracks p.runTakenBySource/runDeathSource; ack recap), 1275bd7 pause tabs (PauseMenu.js StatsTab/SkillsTab, pauseStatLines) + fusion card ingredients (AugmentPicker augment-card-fusion).
User 07:06: my role now = find NEW IDEAS only. Bug/odd fixes go to other threads. Fusion partner badge: never existed; user wants info on fusion card (done).
Not my job anymore: sturdy-shot inconsistency in batch19/20/32 (augments clearing sturdy shots) — hand to coordinator.

## 12-11 새 아이디어 (사용자 지시: 새 아이디어만, 버그/UI는 다른 작업)
제안 5개 (구현 전, 사용자 선택 대기):
1 전리품 무기 (정예 처치 시 무기 드롭, 주우면 20초 궤도 합류, 탄은 못 막음) M
2 다음 보스 세트 2개 중 고르기 S-M
3 적 공격 유도 오사 (돌진/폭발이 다른 적에게도) S-M, 파밍 주의
4 검풍 지대 (회전 가속/역회전 바닥 구역) M
5 숙적 검사 (세트마다 재등장, 강해짐) L
제외 이유: 원 그리기=floorDrawing, 튕기기=knockbackBilliards, 무피격=pacifistCounter/accelPedal 증강에 이미 있음. 필드 이벤트 기존: rush/convoy/blood/ward.

## 12-11 16:45 사용자 답 (아이디어)
1 전리품 무기: 재밌음. 모든 정예가 주면 안 됨 -> 확률 드롭 또는 초월 증강. 2 ㄴㄴ("처맞는게 목표") 3 ㄴㄴ 4 ㄴㄴ 5 일단 ㄴㄴ(자기 클론 발상은 흥미)
새 지시: 성흔에서 해금하는 필드 이벤트 개편. 지금 스프라이트 없이 대충.
현황(코드): enemySpawning.js stepFieldEvent 784~848. 발생 위협도 2, 이후 (lv-4)%5==1|3. 순서 셔플 rush/convoy/blood/ward.
- convoy: 황금 stalker 3, 10초, 처치 결정 6(20% 정수). 끝나면 사라짐
- rush: 약화 fodder 14/18(두번째부터) 15초, 처치 목표. 성공 보상 없음(3초 스폰 휴식만), fodder 결정 20%
- blood: r48 원, 들어가면 즉시 체력 20% -> 보너스 증강 선택 (grantFieldChoiceSync)
- ward: r96 8초 유지 -> 쿨 초기화 + fieldWardUntil 10초 피해 x1.3 (enemyCombat 273). 링웨이브 5초 미룸
그림: drawEffects.js drawFieldEvent 770 원+글자+화살표, Minimap 73. 메타 unlock_field_events metaTree.js 69.
제안 보냄: 수레/균열/제단/비석 + 미니맵 아이콘, 전리품 무기는 초월 증강, 무기 8종(보스 테마별).

## 12-11 17:05 필드 이벤트 개편 push f3006ae
사용자 결정: 보물수레(황금 개체 아님), 러시=플레이어 둘레 큰 도넛 균열+변칙 많이+어렵게, 제단/거점 안 돌진 금지, 재사용 초기화 보상 삭제, 거점=인형 8초 지키기.
구현: enemySpawning FIELD_FX/bladeReach/start·step 함수 4개/dropFieldReward, variants forceVariant, snapshot fieldEvent+fieldEventEnd, 클라 skillCasts moveLocked(팀포·startMove·startDash·이동 스테퍼), skills.js castSpell blink 차단, drawEffects 코드 픽셀 그림, Minimap 색.
거점 보상 결정 10+인장 1은 내 기본값(사용자에게 바꿀 수 있다고 말함). 인형 체력 180*적 power.
남은 것: 진짜 스프라이트(Web UI) 여부 질문 중. 전리품 무기 초월 증강은 답 없음, 미착수.

## 스프라이트 Web UI 등록 (2026-12-11, 28bbd84)
- 920 보물수레 64x48 루프4, 921 균열 조각 64x32 변형4, 922 피의 제단 48x48 루프4 (2x2), 923 수호 인형 40x48 상태4 (온전/피격/금/부서지기 직전).
- 첨부는 기존 스프라이트를 8배 최근접 확대만 함 (attachments/ref-*-8x.png). --check 통과. status 미제작.
- 다음: 사용자가 Mac Web UI에서 생성 → 원본 오면 가공 후 drawEffects.js drawFieldEvent의 코드 그림을 교체. 923은 doll hp 비율로 프레임 선택.

## 12-11 23:07 전리품 무기 push (main)
사용자 결정: 확률 드롭 + 초월 증강(무조건 드롭, 피해 증가).
구현: gameRules LOOT_WEAPON{dropChance .25, 20s, max 4, power .4, orbit 150}, LOOT_WEAPON_OF(정예→무기), LOOT_WEAPON_SIZE, lootBladeKind; 증강 lootArsenal(초월, storm, vals.power 1 → 0.8).
서버: enemySpawning dropLootWeapon/takeLootWeapon(sk.loot), enemyCombat 처치 후 드롭 + 탄 막기 제외(sk-loot*), skillCasting skillBladeAllowed loot 분기, snapshot orb.weapon, transport weapon 분기.
클라: skillCasts takeLootWeapon/lootBlades(sk-loot<Kind>-n), frameUpdater takeOrb, drawActors lootPainter(정예 무기 그림, 망치는 rpsWeapon)+drawLootWeaponItem, mapdraw 바닥 그림.
Lab: augmentGroups blades, codexScenario crowd. AUGMENT.md 행. 그림은 기존 무기 스프라이트 재사용(새 Web UI 등록 없음).
검증: node 스모크(드롭률 ~0.22~0.25, 증강 시 100%, 허용 0.8/0.4, 슬롯 초과 0, 만료 0), 빌드 통과. 화면 확인은 사용자.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmE8vF9pPT2yGJ8NZGgT96gXH/)
# 설명·툴팁 점검 (Tourne Sabre)
- 완료, main에 push (커밋 "설명·툴팁 전수 점검 ..."). 결과 docs/DESCRIPTION_AUDIT.md, 항목표 docs/DESCRIPTION_AUDIT_ENTRIES.md, 도구 tools/desc-audit/audit.js (--impl, --summary).
- 프런트 빌드 못 돌림: frontend/node_modules 없음, 설치는 사용자 yes 필요. bun build --no-bundle로 문법만 확인. 테스트는 AGENTS.md(요청 시에만)라 안 돌림.
- 결정 대기: 효과 미구현 증강 28개(구현 vs 뽑기 제외), 발도 기본 50% 방어 문구, 카지노 로열 황금 타임 치명 배율 없음, speed 주어 36곳, 값 없는 아이콘 97곳, 부분 확인된 수치 불일치(무한 제재소, overCrit, 운석 내려찍기, 성흔 b3 노드들).
- 09:50 UTC: 28개 모두 docs/EFFECT_HOOKUP_AUDIT.md 목록에 있음 확인, DESCRIPTION_AUDIT.md에 기록해 push. 발도·카지노 로열·문체 규칙은 사용자 답 대기.
- 09:56 UTC push 3ba00d4: 이동 속도 표기(+ 제거, 곱연산 배, 겹친 낱말 제거 12곳), 카지노 로열 gold 치명 배율, 정신 집중 이중 방어 제거(발도 기본 50%는 원래 구현돼 있었음). 남은 질문: cd 121·damage 61·crit 22 겹친 낱말, spin + 부호. accelCritSpin은 합연산 표기로 둠 → 효과 연결 스레드가 구현 시 맞출 것.
- 10:06 UTC push a63a101: 전체 아이콘 규칙 적용(낱말 367, + 321, 배 92). 효과 없는 늘어나는 효과 목록은 DESCRIPTION_AUDIT.md.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmEDGKApBR1nbAF7yDTf4HUjd/)
# tourne-sabre 스킨 설계
- User (07:10Z): 스킨 설계 = 스킨 자체 이펙트, 캐릭터 스킨(따로 팔지), 스킬 이펙트, 스킨 추가 효과. 현재 6종 모두 개성 있게.
- Done: docs/SKIN_DESIGN.md pushed to main (commit 9bb9077), docs/README.md 링크 추가. Doc-only, no version entry (rule 0 covers code/data/assets).
- Decided in doc (my recommendation): 검=업적 해금 유지, 갑옷=짝 검 보유 시 재화로 별도 구매(280/3/1), 종루는 묶음 유지, 같은 스킨 검+갑옷=세트 처치 연출. 검 특성 6종은 사이드그레이드.
- Open: 검 특성을 전투 수치에 넣을지(스코어보드 영향) vs 연출만. Asked user.
- Next after answer: 구현 시작 순서 = 데이터/UI → 피격 섬광 → 잔상/대표 스킬 → 갑옷 스프라이트(Mac WebUI) → 특성 → 처치 연출.
- 07:17Z user chose 수치에 넣기. Doc section 6 updated, pushed e8a8a6c. Design task finished; implementation not requested yet.
- 07:21Z user review: no penalties, net gain ok, 타종 harder condition+bigger reward, boss stun ok, phases bigger, gilded add 2nd effect. Revised section 4 traits, pushed f639867. Asked whether to lock numbers.
- 07:26Z 타종 연출 설계 추가 (검신 게이지, 떨어지는 종, 원판+호, 머리 위 종). Numbers approved ('좋은데').
- 07:27Z 패왕: stack removed, 포효 fear (8 kills/3s or elite/boss kill, 2.5s fear r450, +20% dmg taken, normals only, reuse fearUntil). Pushed.
- 07:28Z 굴절 튕김/되튕김 연출 추가, pushed.
- 07:29Z 포효 condition -> on taking damage, 10s cd; crown glows when ready. Pushed.
- 07:30Z crown indicator moved to knight head (any armor). Pushed.

## 2026-12-11 구현 1차 (로컬 커밋, 미푸시)
- 서버 특성 + 클라 이펙트(skillZoneFx looks 5종, skinTraitFx.js 게이지/왕관/서약방패, skills.js 일식 회전·길이) 커밋함.
- 클라 스킨 판정은 서버 attack result의 skinTrait.skin 기준(메타 꺼짐과 일치).
- 공포 적은 nextShot/nextSpecial을 공포 끝까지 미룸.
- frontend-build 못 돌림: node_modules 없음, npm install은 사용자 yes 필요. node --check로 문법만 확인.
- 남음: 버전 답(0.8.0?) 받고 push, 일식 궤적 밝기, 갑옷 데이터/로비 토글, 스킨별 타격·처치 이펙트, EFFECT_DESIGN 색표, 아트 카탈로그, 갑옷 스프라이트(맥 연결 끊김).

## 2026-12-11 16:59 KST
- v0.8.0 (검 특성) 푸시 9c2b887. v0.8.0.1 (5종 피격 섬광, bladeHitFx HIT_SHAPES + swordSkinArt hit.shape, EFFECT_DESIGN 표 채움) 푸시 0380c2d.
- 미리보기 렌더 못 함: 브라우저 없음, canvas 설치는 자동 모드에서 거부됨. 화면 확인은 사용자 몫으로 남김.
- 갑옷 판매/로비 전환은 갑옷 스프라이트(맥 WebUI) 없이는 팔 게 없어서 보류. 맥 연결 끊김.
- 다음 후보: 일식 궤적 밝기, 회전 잔상 5종, 대표 스킬 연출, 처치 연출.

## 2026-12-11 17:03 KST
- v0.8.0.2 회전 잔상(skinTraitFx paintSkinTrail, trailed style.skin) + 내려찍기 무늬(slam.mark, drawSlamMark) 푸시 5f3ddf9.
- v0.8.0.3 대표 스킬: skillZoneFx SKIN_SIG(iaido/crossScar/needleFlight/sawThrow, draw의 skinId), drawEnemies drawAegisShields(검벽), 지옥검 ignite glow 어둡게. 푸시 281d4c6.
- 사용자가 직접 푸시한 이미지들은 적 몸체 재생성 것, 갑옷 아님.
- 남음: 갑옷(맥 WebUI 필수, 사용자 재확인함) → 그 뒤 갑옷 데이터/로비 토글 → 처치 연출(세트 조건이라 갑옷 뒤).

## 2026-12-11 v0.8.1 pushed (2610eea) + WebUI armor registration (b0aa935)
- Armor: META_ARMORS/ownedArmors/equippedArmor in metaTree; POST /meta/armor; metaStore buyArmor/equipArmor; drawState.activeArmorId; knightBodyKey(key, armorId); art:false armors draw base knight + ctx.filter tint.
- Lobby: SkinCarousel 검/갑옷 toggle (top-right); "검 먼저 필요" when sword missing.
- Set kill fx: skinTraitFx.drawSkinKill, gated when ARMOR_MAP[armor].skin===sword skin; elite/boss big.
- WebUI: 924-958 armor sheets registered (status 미제작). When art arrives: put at assets/pixel/knight-<id>/<sheet>.png, register keys like swordsaint (swordSkinArt), set art:true, extend knightBodyKey.
- Backend tests: 13 failures pre-existing at ea25f3e too (not ours).
- Visuals unverified (no browser/canvas here).

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmEGM5Ecy54fkDdsakSaeADuE/)
# 스킬·주문 아이콘 다시 그리기 등록 (2026-12-11)
- Done: commit 98bf583 on main (tourne-sabre). 22 entries 1100–1121 (gameRules SKILLS 14 + SPELLS 8), asset_type icon, 40x40, source_request_size 40x40, status 미제작. --check passed.
- Prompt: 40x40 grid from scratch (fallback: integer-multiple square, one color per cell), colored part 34x34 + 1px #0b1220 outline + 2px margin (matches skillIconOutline.js at 40px), max 16 colors. Attachment = original icon 8x nearest, labeled deformed: idea + color only.
- blink uses dash.png in game (SkillIcon ICONS.blink=dash) -> 1114-blink-icon uses dash.png as example.
- Not included: 36 other PNGs in assets/pixel/skills (retired abilities or augment icons like smite, mirror-shield, decoy shared). Offer only.
- Not done: game hookup (wait for user's generated images).

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmEJmSfwzTtfEWjM6vziPdkk1/)
# Tourne Sabre 푸시·배포 (2026-12-11)
- 10분 대기 후 main 3d9235a 기준. 미출시 → v0.8.2(패치), version:sync, frontend-build exit 0, 커밋 65ca87e push-main.
- deploy.js --check: 공유 모듈 검사·빌드·서버 이미지(healthz, 번들) 통과. Chrome 없어 로비 검사 불가(Chrome 설치는 거부됨).
  대신 jsdom으로 빌드 로비 렌더 확인: lobby-title "TOURNE SABRE", 오류 0 (matchMedia·canvas 스텁).
- release 1ae7463(v0.7.30) → 65ca87e 빨리감기 푸시(git push origin sha:release). render.yaml: branch release autoDeploy.
- 이 컨테이너 네트워크가 onrender.com 차단, GitHub 배포 상태 API도 막힘 → 라이브 사이트 확인 못 함. 기대 번들 main.a7c2b51c.chunk.js.
- 자동 테스트는 AGENTS.md(요청 시에만)에 따라 안 돌림.

# 버전 기록 정돈 (2026-12-11, 두 번째 요청)
- 게임 속 기록은 frontend/VERSION_HISTORY.md → version:sync → frontend/src/version.js. 이 파일은 저장소에 커밋되어 있음(로컬 전용 아님).
- 5개 서브에이전트로 나눠 다시 씀: 태그·내부 항목·스프라이트 번호·코드명·세부 수치·비밀 코드(almighty 등)·제작자 아이디 제거. 569→530 항목, 버전 123개 유지.
- v0.8.2.1(리비전)로 올리고 d633b8c를 main에 푸시. release는 안 건드림. 실제 비밀 코드 기능(cheatCodes.js)은 그대로.

# 재배포 (2026-12-11 09:02)
- "배포해줘" 받고 main d633b8c(v0.8.2.1) 그대로. 새 커밋 없음. 점검 1~3 통과, jsdom 로비 통과 → release 65ca87e→d633b8c 푸시. 라이브 확인은 여기서 불가.

# 세 번째 배포 (09:33)
- main 1f9cb4b 위에 v0.8.3 커밋 30d8303b, 점검 1~3·jsdom 통과, release d633b8c→30d8303b.

# 네 번째 배포 (09:49)
- main 3aa3289 위에 v0.8.4 커밋 0d14058, 점검 1~3·jsdom 통과, release 30d8303→0d14058.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmEMt2XnMbHeETaG2nJ71hqos/)
# ArcBlade 스킬/주문 밸런스 (2026-12-11)
- 커밋 fd26bd7 main 푸시, 배포 안 함. 부메랑 쿨 3초·1.7배, 십자참 쿨 4.5초·줄 90%, 쌍검 쿨 3초.
- 측정: tools/stats/wave-share.js --seeds 64 --dmg 0.4 (RUBRIC 기준, 한계 비중). frontend/node_modules 없어 /opt/node-tools의 typescript로 변환하는 preload(/home/claude/sim/tsloader.js, 세션 한정)로 돌림. 설치 안 함.
- 결과(뒤): 역회전 .29 거대 .28 가속 .30 찌르기 .18 쌍검 .27 포탑 .25 부메랑 .32 내려찍기 .31 십자참 .34 바늘비 .23 발도 .37 톱날 .22 받아치기 .14 검벽 .20.
- 주문(240초×8시드): 혼자 돌진 .24 점화 .25 피의연료 .07 검막 .08, 나머지 0(유틸). 4스킬 킷에선 점화 .10 피의연료 .08 돌진 .02. 안 바꿈.
- 발도 450% 시험 .35, 0.37이라 그대로 둠. 쌍검 지속 4초안은 만검 무도(지속 4초)를 무의미하게 해서 버림.
- 프런트 빌드·자동 테스트 안 돌림(node_modules 없음, AGENTS.md상 테스트는 요청 시만).
- RUBRIC에 재평가 대상 메모 추가(증강 스레드용).

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmENKTAZyYwWGhK2XQgm4Wqeq/)
# 위협도 4 적이 적다 (Tourne Sabre)
- 원인: PvE 스폰 수는 위협도와 무관(1인 상한 8, 1초 1~2마리, spawnPlan). 위협도 4는 pveNormalPool이 세트 첫 단계라 회전 검사 1종만 반환, 이벤트·중간보스도 없음. 시뮬(6시드, 1.5초마다 1킬): 위협 3·4·5 모두 웨이브당 약 31마리, 평균 생존 6.5.
- 변경(1f9cb4b, main 푸시): bestiary.js PVE_MIN_POOL=3, 테마 적이 3종 미만이면 stalker, charger 순으로 채움. 위협 9/14 등 다른 세트 첫 단계, 지네왕 후반 풀(2종)도 함께 해결.
- 문서: ENEMIES.md/PVE_ROADMAP.md 보스 8·13·18, 정예 6·11·16, 선봉 3, 스폰 수치, 없는 '최대 5종' 규칙 삭제.
- 안 한 것: 테스트 실행(AGENTS.md: 요청 시만), frontend-build(VERSION_HISTORY 한 줄만), 버전 번호 올리기(배포 때).
- 남은 선택지: 수 자체를 늘리려면 spawnPlan의 PvE 상한(6+2×인원, 최대 12) 조정 필요. 사용자 답 대기.
- 시뮬 스크립트는 세션 작업 폴더(/home/claude/sim/density.js), 영구 보관 안 됨.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmESD5KyVtHG5ZDuMPnDxpq96/)

## 2026-12-11 09:03 UTC 대기 작업
- 사용자 요청: Mac이 원본(880–886, 890–893, 920–1018)을 푸시하면 검수(10/10 기준) → 합격분 게임 연결 → 빌드 → main 푸시 → 이어서 배포(git push origin main:release, 1회) → 배포 버전 한국어로 보고. 빌드 실패면 배포하지 말고 보고.
- 매시간 감시 루틴이 새 원본 푸시를 알려 줌. 09:03 확인 시 아직 새 원본 없음(HEAD 0f84f138).
- 연결 방법: docs/SPRITE_ANIMATION_AUDIT.md "## 남은 일" 참고(1012–1017 <종류>Walk 키, 1018 smithSparkFan, 971–1011 같은 키 이미지 교체).

## 2026-12-11 09:35 UTC 이펙트 연결 점검 (커밋 9f09b972)
- 기존 시트로 연결 6개: healBeamSmite(heavenSmite), contactCounterBlade(art416), ghostPhantomLord(art397, 서버 fromX/fromY 추가), wallBang(art418, 은퇴), delayStamp(art410), exhaustResonanceBreak(art381). flashSlash는 경로 정상.
- 서버 구현 없는 증강 29개 + 일부 미구현 4개 → docs/EFFECT_HOOKUP_AUDIT.md. 사용자에게 구현할지 물어봄(답 대기).
- 사용자 규칙: 앞으로 이펙트는 거의 다 기존 재사용, 새 이미지 필요하면 반드시 WebUI 등록(다음 id 1019).

## 2026-12-11 19:16 KST
- 33개 증강 + 빠진 보너스 8개(거검 파쇄·원심 연장·화장터·치유의 화단·과충전 포탑·대신 맞는 인형·흡수 가속·힘의 강탈) 구현, 곱연산 설명 ~배로: d05047b6.
- 맥이 27bd0ca8에서 원본 22장을 이미 가공·게임 연결함. 직접 검수: 합격 12(880,885,890,891,892,920-926), 불합격 10 → 1019~1028로 재요청(487af5ec). 불합격분은 새 원본 올 때까지 지금 그림 유지.
- v0.8.5 release 14461fba 배포(git push origin main:release). 클라우드라 deploy.js 라이브 점검은 못 돌림: 맥에서 node scripts/deploy.js --verify 필요.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmETCnxvp3XSpsssbGGqviDLW/)
# Tourne Sabre 편의성/UI 개선 (모바일 포함)

User asks (2026-12-11): UI must consider mobile; examples: currency drops tiny vs XP 결정; 신기록 should be big top banner that fades.
Repo rules (AGENTS.md): no self UI/browser checks, no auto tests unless asked; build via scripts/run-logged.js frontend-build; log line under ## 미출시; push-main.

Done (pushed to main, not deployed):
- e67703d: mapdraw.js CURRENCY_DROP_SIZE 40 / SHARD 64 / jackpot 80 (integer 4x/5x of source px). PersonalBestBanner (App.js) top-center, 3.2s, CSS .personal-best-banner in App.css.
- 3c30d1b: touch pause menu: tab panel flex-scrolls, tabs 44px, bigger stat/skill text, hide "(Esc)" on touch. RunResultSummary component: recap split to two lines.

Gotcha: eslint-plugin-react-hooks 4.3.0 path-count overflow in App(): adding && branches in App body/JSX triggers false "called conditionally". Move conditionals into small components.

Next ideas (not done): more mobile polish only on user's word; user to check screens.

2026-12-11 07:30: d7e26c7 contract seal chains fit drawn hex (ContractSigil.js useStageFit measures stage px + CSS scale).
Ideas offered (from code survey): auto-pause on app switch (canvas.js:553), ban button tiny+no confirm (meta-tree.css:494, AugmentPicker.js:683), touch skill desc hover-only (App.css:99), no low-HP warning, offscreen arrows only boss/golden (drawEffects.js:271-329), elite drops no auto-collect (enemySpawning.js:184), touch btns <44px on small screens (App.css:369, pixel-ui.css:936), revive '런 종료' no confirm (RevivePrompt.js:33), no peek during augment pick, lobby no per-difficulty best. Waiting on user's pick.

2026-12-11 07:48: user picks: 1 auto-pause yes, 2 ban = remove & replace (성흔), 3 no, 4 yes, 5 gems/chests/events (not elites), 6 no, 7 yes, 8 no, 9 want to see owned augments while picking, 10 no (ugly).
Pushed 1e458de: visibilitychange->openPauseMenu (App.js), drawLowHealthEdge <30% + drawPickupPointers (drawEffects.js, called mapdraw end), touch btn 44/48, pause btn 44.
Findings: solo run lives in browser Worker (soloWorker.js, reconnectGraceMs 0); no server, no resume. Ban = 성흔 node b3_ban_extra "선택과 배제" (metaTree.js:74, fortune/offer_dopamine, 4 ranks, also +3%/rank extra card, prereq of fate_surge/double_pick/unlock_transcendent_fortune). Picker already shows owned augments as chips "보유 증강 N" below cards (AugmentPicker.js:694, compact).
Open questions to user: ban replacement choice; what they see on return from background; whether picker chips are enough.

## 07:58 증강 제외 제거 (fa25aa5, push 완료)
- 사용자: "아냐 높이지도 마라. 그냥 3%로 해" → b3_ban_extra 노드는 추가 카드 3%/랭크만 남김, 이름 '선택과 배제' 유지.
- 제거: canvas/map banAugment, AugmentPicker 제외 버튼·onBan, App import/prop, .augment-ban CSS, backend banOfferSync·hud maxBans/bansUsed·augment:ban 핸들러, INDEX.md 목록. bannedAugments 데이터 경로(playerdb 등)는 늘 빈 값이라 남김.
- 다른 세션이 main에 'v0.8.0' 버전 커밋(9c2b887)을 올려 이전 변경 줄들이 v0.8.0 아래로 감. release는 여전히 v0.7.30(1ae7463), 배포 안 됨.
- 남은 질문: 노드 이름 바꿀지, 백그라운드 복귀 때 로비/오류 중 무엇인지(판 이어하기 저장 제안), 증강 고를 때 '내 증강' 버튼 필요한지(지금은 카드 아래 보유 증강 칩).
- 08:00 노드 이름 '한 장 더'로 변경(b8f3896, id b3_ban_extra 유지). 남은 질문: 백그라운드 복귀 화면, '내 증강' 버튼.
- 08:05 모바일 증강 선택 '내 증강' 버튼+전체 목록 시트 (AugmentPicker OwnedAugmentsToggle/Sheet). 남은 질문: 백그라운드 복귀 때 로비/오류? 솔로런은 Worker라 서버 유지 불가, 저장·이어하기 직렬화 없음(soloWorker 63줄).
- 08:15 판 이어 하기 (ea25f3e). 사용자: 다른 앱 갔다 오면 초기화됨(페이지가 버려짐). 
  - backend/src/game/runResume.js: snapshot(기록 일부+위협 단계+playLog 시간·합계), apply(새 Worker에서 jumpToThreat, 재화·부활·pity·제안 복원), applyLog. gameplayTransport: 'run:snapshot' 핸들러, player:join payload.resume.
  - frontend: map.runSnapshot/addPlayer(resume), canvas saveRunForResume/pendingRunResume/resumeRun/clearRunResume(endRun에서 지움, localStorage 'tourne-sabre-run-resume', 30분), App: 5초마다·pagehide·hidden에 저장, 연결되면 저장된 판을 일시정지 메뉴로 다시 엶.
  - 잃는 것: 필드 적·구슬·이벤트, 진행 중 보스(처음부터), 쿨다운·버프·보호막, 보스 순서. 화면 확인은 사용자 몫.

## 2026-12-11 팝업 묶음 (cb28dec, main에 올림, 배포 안 함)
- popupMotion.js: 로비 창·교환소 clip-path 펼치기/접기. popup-motion.css: 가운데서 펼치기·살짝 뜨기·배경 어둡게(기존 셀렉터 대상).
- MetaTreeModal: 별 anchor에 --unfold-x/y/delay(심장 기준 거리 0~450ms), 선은 withUnfoldTiming으로 delay/dur. 설명창은 스테이지 밖, 창 아래(bottom 64px)/위(top 52px), 고른 별이 화면 55% 아래면 위.
- 설정 중 하단 메뉴·버전 표시 숨김은 App.css :has 규칙. 빈 곳 탭 = useBlankTapEscape.js (아무것도 안 열린 로비·게임 화면은 제외).
- App.js 큰 컴포넌트에 && 체인 넣으면 hooks 린트 오탐 → 훅/자식으로 뺄 것.
- 남은 일: 사용자가 폰에서 확인.

## 2026-12-11 판 끝 결과 창 (main에 올림, 배포 안 함)
- RunResults.js + run-results.css: 요약/준 피해/받은 피해/기록 네 쪽. 판마다 한 번 자동으로 열림(sessionStorage 키), dps 판은 제외.
- 서버 playLog가 dealtBySource·killsByType·보스 목록을 모음 → gameplayTransport runStats → kill ack의 result.stats.
- 코인 획득량은 coins.js runCoinTally로 셈.
- 한계: skill 플래그가 없는 스킬 타격(찌르기·회오리 등)은 "검 베기"로 묶임.
- v0.8.3은 다른 세션이 배포했음(내 앞선 일시정지·팝업 작업 포함). 결과 창은 아직 미출시.

## 2026-12-11 증강 선택(폰) 아래 고정 바
- AugmentPicker.js TouchPickFooter: 고정 바(.augment-confirm-bar) 안에 [아이콘 보기 | 내 증강 N] 줄 + 선택 버튼. 아이콘 보기는 누르면 바 위로 아이콘 설명이 펼쳐짐(max 32vh).
- 헤더의 내 증강 버튼은 없앰. 바 위쪽은 일시정지 창과 같은 점선 테두리.

## 2026-12-11 10:01 결과 창 넘기기 + 성흔 펼치기 다시 (main, 배포 안 함)
- 결과 창: 탭 없앰. 아래 nav [◀ 점·쪽이름 ▶], 좌우 밀기, ←/→ 키. 쪽 안에서만 넘칠 때 스크롤. BAR_LIMIT 6. 받은 피해 수치 5개 한 블록.
- "없음" 원인: 업데이트 직전 판(v0.8.3 페이지)이 끝나고 reloadIfUpdated가 결과를 sessionStorage에 넣어 새 페이지에서 띄움 → stats 없음. 이제 stats 없으면 준 피해·기록 쪽 건너뛰고 요약에 안내. 서버 이어하기 경로는 node로 확인: stats 이어짐. runResume RUN_FIELDS에 runTakenBySource·runDeathSource 추가.
- 성흔: 노드 제자리. 선 delay=d(x1)+120, 도착 d(x2)+200. 노드 --unfold-delay=d+200: .pixel-disc conic mask(@property --ring-sweep) 170ms, 아이콘 pop 260ms(+130ms). 심장은 0ms pop.
- 배경 별: makeStars dense=clamp(1,2.4,sqrt(90000/(w*h))).

## 23:03 KST
- fcb34e595 pushed (no deploy): fortune header portrait bottom 56px (MetaTreeModal BRANCH_HEADERS), `.lobby-card-settings > .lobby-currencies{display:none}` in App.css (JSX conditional tripped eslint rules-of-hooks false positive in App), useBlankTapEscape dispatches Esc in empty lobby too.
- Pixel vs smooth constellation mock from user's screenshot: /mnt/project-files/tourne-compare/seongheun_full.png, seongheun_zoom.png (left = current pixel, right = smooth mock). Script /tmp/cmp/smooth.py (lost with session). Waiting on user's pick. If smooth: PixelConstellation.js lines → canvas antialiased lineTo, rings → CSS border/svg circle instead of pixel-disc.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmETshhpPWkkSN249jsYsPkh6/)
# 증강 밸런스 이어서 (Tourne-Sabre)
- 클론: /home/claude/tourne-sabre (얕은 클론). main에만 푸시, release 금지. 게임 수치는 사용자 확인 전 변경 금지.
- 2026-12-11 커밋 0f84f13 푸시: NERF_DRAFT 35장 근거 대조. audit json 13장 점수 수정, OUTLIERS 재생성, RUBRIC·HANDOFF 갱신.
- 확인한 사실(코드): 쿨은 지속 뒤부터(skills.js ~677 now+lead+cd), 검 180°/s=2초/바퀴, 태엽 회전 보너스는 태엽당 +15%(skills.js 461), 야바위 불발은 시전 시점 남은 쿨(지속 포함) 절반, 모아찍기 충전은 쿨 지연 없음, 십자참 출혈 0.25×3초/줄.
- 하향 불필요로 바뀐 5장: comboAccelCross 20, mirrorGiant 25, catPunch 22, electrified 15, jackpotOverdrive 42 (적중 3회/s 가정).
- 남은 결정(HANDOFF 순서): 1 초안 30장 적용? 2 불가침 코드 3 설명 숫자 4 나머지 센 카드 5 약한 125장 6 쿨-10% 7장 7 하이롤러.
- 다음: 사용자에게 1번부터 하나씩 질문.
- 12-11 22:54 KST: 사용자 "한 장씩, 10장씩 끊어서". 하향 대상은 실제 29장(passiveReverse는 원래 변경 없음; NERF_DRAFT의 "30장" 문구 고칠 것). 1~10번(titanForm~wildBoomerang, 표 순서) 보냄, 답 대기. 다음: 11 gravity ~ 20 critRhythmCross, 그다음 21 rainbowKing ~ 29 thousandScars.
- 12-11 23:0x: 1~10번 결정 반영, 커밋 6afed59 푸시(VERSION_HISTORY [패치] 한 줄, 설명 숫자 같이 수정, audit/input/OUTLIERS 갱신, NERF_DRAFT에 "적용 기록"). 검들의 합창 하향 안 함. 부메랑 떼: 3개 + 각도 크게 → spreadDeg 값(지금 18, 이웃 사이 각) 사용자 확인 대기, 36 제안. frontend-build는 frontend/node_modules 없어 못 돌림(설치는 사용자 허락 필요).
- 다른 작업이 찌르기 쿨을 3→1.5초로 바꿈(미출시). 정밀 찌르기 점수 18은 개편 전 비중 기준.
- 11~20번 보냄(gravity~critRhythmCross), 답 대기.
- 12-11 23:2x: 11~20 답 반영. 커밋 d9e2220(부메랑 떼 3개 60°, 생명의 뿌리 2.5%/상한 20%·스택상한 vals에서 계산, 치명의 리듬 forceCrossCrit 삭제(skillZones), 암시장 2개) + 88cb44a(배치 재정렬 복구, VERSION_HISTORY). 주의: 새 증강 lootArsenal 추가로 build.js 배치가 밀림 → realign.js 방식(id 기준) 사용. lootArsenal 미채점.
- 생명의 뿌리 최대 체력 증가는 원래 코드에 없음(player.healVitalGrowthStacks만 세팅, 아무도 안 읽음; hpmax는 클라 stats에서 옴).
- 불가침 체력: vals에 hpScale 넣고 gameRules.js:1418 hpScale 곱에 scale('untouchable','hpScale') 추가하면 됨.
- 질문 대기: 모아 찍기 1.5(반경·피해 둘 다?), 모아 베기 길이·폭·피해 값, 태엽 감기 바퀴당 회전값·이펙트, 불가침 체력값(+10% 제안), 생명의 뿌리 체력 구현 여부, 부메랑 떼 35점(피해 −45% 제안), 치명의 리듬 13점.
- 남은 21~29: rainbowKing, elasticArm, aoeAbsorb, bossTransform, parryPro, glassCannonApex, critLotto, turretLegion, thousandScars.

## (cmsg_01W5MfoqgrcVD1FQnCqFSZmEXyFc9N48wHXW7NLzZeDHYE/)
# Tourne Sabre 버그 찾기 (thread notes)

Scope: bug fixes only (another thread does new ideas). Stay out of sprites/effects/frost, augment balance, end-of-run summary/pause screen/fusion card.
AGENTS.md: no automated tests / server / browser checks unless user asks; frontend change needs `node scripts/run-logged.js frontend-build` (needs frontend npm install -> needs user's yes, asked).

## Pushed fe8ce55 on main (2026-12-11)
- runtime.js handleAttack: attack runs on a copy; new keepAttackWrites copies back smallWinStacks, goldenKills, devoured, invulnerableUntil/sleepUntil (max), hp gain (capped).
- progression.js castSpellSync: gate heal/ignite/exhaust on arena sk.castAt via cooldownSync (refunds/resets/per-spell cut); spellTimes kept only as no-arena fallback. reviveSync -> hpCap. playerRecord sends smallWinStacks.
- map.js: client hpmax applies smallWinStacks.
- skillCasting clearShots, skillZones sk.shots guards / parryShotReflect auto / dash reflect+airFlip now skip s.unblockable.
- VERSION_HISTORY 미출시 got 5 [패치] lines.

## Judged intended (not changed)
- magnetTip 자석 칼끝, underUmbrella 우산 아래: descriptions say they erase enemy shots; both already skip unblockable. Base sword rule (docs/ENEMIES.md) is about the bare sword.

## Open
- Frontend build not run (no node_modules). Asked user whether to install and build.
- Not checked: backend test suite (not requested).

## 2026-12-11 07:45
- User said install+build. npm ci in frontend, frontend-build exit 0 (pre-existing lint warnings only, none in map.js).
- Noted for later: codexScenario.js:121 duplicate key 'smiteStun' (lint no-dupe-keys) — possible bug, not touched.

## 2026-12-11 07:55
- User: "경고들 다 수정하죠". Fixed all 12 build warnings, pushed deaac862; rebuild says "Compiled successfully" (no warnings).
- Judgment calls: blink icon maps to dash on purpose (blink merged into dash spell in v0.5.21), so only the unused import was removed; dashFrom was left over from removed mirrorDash; smiteStun kept the entry with augments:['smite'].

## 도감 몬스터 툴팁 전수조사 현재 상태
- 끝남: 도감 문구 59곳 수정(6950ff9). 버그 8곳 코드 수정(368fcae): 속박(root:true)이 0.8초 동안 이동 속도 10%로 묶음, 대장장이 불똥 쳐내기 가능, 전령 신호 중 감속(×0.3), 대심판관 고리 통로가 전장 중앙을 향함, 뿌리 왕관 매듭당 받는 피해 20% 감소, 성문 원수 성문이 플레이어 쪽으로 쓰러짐, 새끼새 windBrood 적용, 밸브 기사 증기 수치를 설정값(ventMs/ventLength/ventTick)으로 연결(동작 동일).
- 장창 들고 있는 창 피해: 버그 아님으로 판단해 손대지 않음(창이 windup 때만 그려져서, 고치면 보이지 않는 창에 맞음). heldDamage 설정은 죽은 값.
- 남음: frontend-build·테스트 안 돌림(클라우드에 node_modules 없음). 배포 안 함. patch 파일 없음.
- 1번 증강 확인 중 발견: 생명의 뿌리 maxHpPerCast는 gameRules에만 있고 백엔드에서 최대 체력에 쓰이지 않음(구현 필요).

- 다음에 이어서 할 일(순서대로):
  1. 맥에서 `node scripts/run-logged.js frontend-build`로 빌드 확인(이 작업은 빌드 안 돌림).
  2. 도감에서 확인: 정원사·늪지 뿌리괴·뿌리 왕관 뿌리 길에 맞으면 잠깐 묶이는지, 대장장이 불똥을 검으로 쳐낼 수 있는지, 전령이 나팔 불 때 느려지는지, 성문 원수 성문이 플레이어 쪽으로 쓰러지는지.
  3. 사용자가 원하면 도감 툴팁 전수조사를 스킬·주문·증강 쪽으로 넓힌다(사용자: "우선은 몬스터"). 방법: 도감 텍스트(frontend/src/skillBook.js, gameRules.js)를 백엔드 코드와 대조, docs/DESCRIPTION_STYLE.md 문체, `node tools/desc-audit/audit.js --summary`로 점검.
  4. 생명의 뿌리 최대 체력 증가 구현 여부는 1번 증강 밸런스와 함께 처리.
- 몬스터 도감 문구 위치: frontend/src/enemyNames.js (ENEMY_SUMMARY, BOSS_PATTERNS, VARIANTS). 정답은 backend/src/game/bestiary.js·bossElites.js·lateBossCombat.js·variants.js.

## 프레임·이미지 현재 상태 (2026-12-12, effect-image-plan 880~1124)
- 연결·검증 완료: 880 885 890 891 892 909 910 911 920~926 932 933 938 939 940 942 943 947 953 954 969, 971~973, 975~992, 994~1003, 1005~1014, 1016~1020, 1022~1057, 1061~1064, **1100~1116(스킬·주문 아이콘 17종)**
- 보류·재등록: `1021-charger-walk-redraw` → `1122-charger-side-walk`(3/4 측면 시점 통일)
- 미제작(9장): `1058~1060`(선봉 돌격장 위협도 3), `1117~1121`(주문 아이콘 5종), `1122-charger-side-walk`
- 재검수 미달·재요청 후보(`SPRITE_ANIMATION_AUDIT.md`): `1055`(rigid 0.09), `1056`(rigid 0.16), `997`·`1052`·`1053`·`1051`·`1062`(noise 0.136~0.165), `1013`·`1012`(rigid 0.62~0.72)
- 원본 수령(별도 검토): `1123-stigma-b1-atk`, `1124-stigma-b2-crit-chance`
- 이번에 고친 것(main 60f3ae58): 고철 굴림꾼 자국 → 갈라진 용암 땅(rollerScorch), 중력장 고리 256px 재제작 + 안쪽 흐린 소용돌이
## 전리품 무기·새 아이디어 현재 상태 (2026-12-12) — "pending.md에서 하던 걸 이어서" 용
담당 범위: 새 게임 아이디어만(버그·UI 수정은 다른 작업). 다른 작업 영역 손대지 말 것: 적 스프라이트·애니메이션·이펙트 감사(프레임 작업), 스킬 계수·자동시전·검 길이·검벽(증강/스킬 작업).
시작 전: AGENTS.md 읽기, 코드는 grep 후 수십 줄만 읽기, 테스트·서버·브라우저 확인은 사용자가 요청할 때만, push는 `node scripts/run-logged.js push-main`(main 직행, release·배포 금지), 바뀐 것마다 frontend/VERSION_HISTORY.md "## 미출시"에 한 줄. 작업 노트: /mnt/project-files/.task-notes/cmsg_01W5MfoqgrcVD1FQnCqFSZmE7jLyEYs3mWXvc4vRbf3wwp/working-notes.md

### 끝난 것
- 필드 이벤트 개편 f3006ae: 보물수레(황금 아님), 무쌍 러시(도넛 모양 균열, 변종 많이), 피의 제단, 수호 인형 8초 지키기, 제단·수호 안에서는 돌진형 기술 잠금, 쿨다운 초기화 보상 제거. 코드: backend/src/game/enemySpawning.js FIELD_FX(9행)와 828~930행 이벤트 단계 처리, frontend/src/drawEffects.js drawFieldEvent(959행)·dollFrame(931행)·drawTreasureCart.
- 스프라이트 920~923(수레·균열·제단·인형) 연결은 맥 세션이 27bd0ca8에서 함(effectArt.js fieldTreasureCart 등). 수레 진행 방향 뒤집기·인형 체력별 프레임 수정 245e551e.
- 전리품 무기 c067d2b6:
  - 규칙: frontend/src/gameRules.js LOOT_WEAPON(드롭 25%, 20초, 최대 4자루, 피해 40%, 궤도 150), LOOT_WEAPON_OF(정예 24종 → 무기 8종), LOOT_WEAPON_SIZE, lootWeaponOf, lootBladeKind. 초월 증강 lootArsenal '전리품 무기고'(무조건 드롭, 피해 80%).
  - 서버: enemySpawning.js dropLootWeapon(정예 처치 시 kind:'weapon' 구슬)·takeLootWeapon, enemyCombat.js(드롭 호출, 전리품 칼은 적 탄 못 막음), skillCasting.js skillBladeAllowed의 loot 분기, enemySnapshot.js weapon 필드, gameplayTransport.js orb:collect weapon 분기.
  - 클라: skillCasts.js takeLootWeapon·lootBlades(칼 id sk-loot<Weapon>-<n>), frameUpdater.js takeOrb weapon 분기, drawActors.js LOOT_WEAPON_ART(379행)·lootPainter·drawLootWeaponItem, mapdraw.js 바닥 아이템 그리기.
  - 등록: augmentGroups.js blades, codexScenario.js lootArsenal:{crowd:true}, docs/AUGMENT.md 행.
- 사용자가 거절한 아이디어(다시 내지 말 것): 다음 보스 세트 고르기, 적 공격이 다른 적도 맞히기, 검풍 지대, 숙적 검사(지금은 보류, '나를 닮은 분신' 쪽은 흥미 있다고 함).

### 사용자 답 기다리는 것
- (해결됨 2026-12-12) 무기 그림 20종(1165~1184) Web UI 등록 완료(`--check` 통과, `미제작` 상태).
- (해결됨 2026-12-12) 로컬 브라우저(`http://localhost:3000`) 로비·도감·솔로 PvE 전투 화면 무오류 확인 완료.

### 그다음
- 전리품 무기(35%·25초)·필드 이벤트(수레 14초·러시 20~26마리/변종 45%·수호 파편 12) 1차 수치 조정 반영됨. 추가 실플레이 피드백 시 미세 조정.
- 새 아이디어 계속 찾기(사용자 지시). 방향이 바뀌는 건 먼저 물어보기.

## 편의성/UI (결과 창·증강 선택·성흔) 현재 상태
- 끝난 것: 결과 창 화살표 넘김·폰 한 화면, 증강 선택 폰 하단 고정 바, 성흔 펼침 연출, 폰 별 밀도, 초기화 버튼이 운명의 성운 가리던 것, 설정 창 재화 숨김, 로비 빈 곳 Esc (fcb34e595), 성흔 연결선·노드 원을 매끄러운 선·원으로 (bfbed67f7).
- 남은 것: 매끄러운 성흔 선·원을 폰에서 직접 보고 굵기 조정(브라우저 확인 못 함). 배포 안 함.
