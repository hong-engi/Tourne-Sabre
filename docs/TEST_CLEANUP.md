# 테스트 정리 분류표 (2026-12-05)

기준: [DEVELOPMENT.md의 테스트](DEVELOPMENT.md#테스트).

**기준 코드**
- 대상: **A** 일시정지·재개 타이머 / **B** 저장·이어하기·튜토리얼 단계 복원 / **C** 화면↔엔진(서버·Worker) 상태 형식 / **D** 이동·충돌·넉백 물리(NaN·무한대·관통·폭주) / **E** 피해·회복이 0 이하·NaN이 되지 않음, 중복 적용 없음 / **F** 키 입력(한글 자판 물리 `code` 포함)·포커스 / **G** 실제로 깨진 적이 있는 버그의 재발 방지
- 금지: **금1** 문구 비교 / **금2** 밸런스 수치 / **금3** 적·보스 패턴의 횟수·주기·순서 / **금4** CSS 클래스·DOM 구조·강조 개수 / **금5** 증강·스킬 하나하나의 효과 / **금6** 렌더러 호출 순서·캔버스 세부
- **대상 외**: 대상에도 금지에도 해당하지 않는 항목(Lab 편집 도구, 로그 파일 형식, 보상 제시 규칙 등). 기준의 "새 테스트는 대상에 해당할 때만"에 따라 지운다.

**판정**: 남김 / 고침(고쳐서 남김: 문구 대신 역할·라벨, 수치 대신 관계) / 지움. ✖ = 2026-12-05 실행에서 실패한 테스트.

## 정리 전 분류 요약

| | 전체 | 남김 | 고침 | 지움 | 실패(분류 시점) |
| --- | --- | --- | --- | --- | --- |
| 백엔드 | 279 | 47 | 65 | 167 | 57 |
| 프런트 | 178 선언 (실행 194) | 45 | 60 | 73 | 25 |

(프런트는 `test.each`를 한 선언으로 센 값이다. 작업 후 실제 실행 개수로 다시 보고한다.)

실패 57 + 25개 중 **남김으로 분류된 것은 없다.** 실패 테스트는 모두 "고침"(새 동작에 맞게 관계 검사로) 또는 "지움"이다.

**삭제한 테스트 파일**은 백엔드 `leash.test.js`, `synergyBatch29.test.js`와 프런트 `Minimap.test.js`, `SkillIcon.test.js`, `hazardAnimation.test.js`, `effectAnimation.test.js`, `mapdraw.test.js`, `reverseAfterimage.test.js`, `skillIconOutline.test.js`, `labScene.test.js`다. `progression.test.js`는 1개를 고쳐 남겼다.

**범위**
- `frontend/src/mapdraw.test.js`는 작업 재개 시 삭제 상태였다. 이전 분류 기록에 언급된 미커밋 1줄은 현재 작업 트리에서 확인할 수 없다.
- `tools/effect-images/server.test.js`(6개)는 범위(백엔드·프런트) 밖이라 손대지 않는다.
- 운영 모듈(`skillIconOutline.js`, `hazardAnimation.js`, `codexScenario.js` 등)은 앱이 쓰므로 테스트와 함께 지우지 않는다. 테스트 전용 import·헬퍼만 지운다.

---

## 백엔드 `backend/src/game/`

### enemies.test.js
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 8 | all three archetypes spawn near an active player… | 지움 | 대상 외 — 스폰 위치 |
| 14 | tutorial waits for movement and limits enemies until the first experience pickup | 남김 | B — 튜토리얼 단계에 따른 스폰 개폐 |
| 49 | charger telegraphs, locks its aim, charges, then coasts | 지움 | 금3 — 돌진 단계 순서 |
| 62 | weapon attacks apply cooldown, drop XP orb once… | 남김 | E — XP 한 번만, 사망 시 제거 |
| 70 | ✖ body contact triggers once until separation… | 고침 | E — 접촉 피해 중복 없음. 피해·넉백 수치 대신 "떨어지기 전 1회, 떨어진 뒤 다시 1회" |
| 89 | stalker contact follows the paired screen positions | 남김 | C — 화면 기준 포즈(enemyView) 판정 계약 |
| 104 | sword geometry follows size | 지움 | 금2 |
| 109 | a longer player sword has one blade hitbox… | 지움 | 금2 |
| 122 | player weapon contact reflects shots and the sword grip deals damage… | 고침 | E — 기본 검 피해 > 0만 남기고 반사·증강 비교 삭제 |
| 141 | bowling contact mode suppresses the fallback sword… | 지움 | 금5 |
| 151 | ✖ charge destination stays fixed… cannot overshoot | 고침 | D — 종점 고정·남은 거리 감소·오버슛 없음을 관계로 |
| 172 | AI snapshots never expose monster name fields | 지움 | 대상 외 |
| 178 | ✖ body contact never moves the player server-side… | 고침 | D/E — 서버에서 플레이어 위치 불변, 몬스터끼리 피해 없음 |
| 190 | enemy attacks respect the global and per-source hit windows | 남김 | E — 같은 공격원 중복 피해 없음 |
| 197 | a fast blade that passed an enemy between attack requests still hits it | 남김 | D — 관통 방지 |
| 206 | one blade pass hits an enemy once even across several attack requests | 남김 | E — 한 번 통과에 한 번 피해 |
| 214 | ✖ threat rises with player level in pvp… | 지움 | 금2 |
| 224 | ✖ pvp mode spawns by nearby max player level… | 지움 | 금2 |
| 239 | bomber fuses when close, then explodes… | 지움 | 금3 |
| 251 | a bomber cut down by the sword is defused… | 남김 | E — 처치된 폭탄은 피해 없음 |
| 259 | spitter aims, fires shots… | 지움 | 금3/금5 |
| 287 | splitter pays the same total XP with three or four mites | 고침 | E — 개수와 무관하게 XP 합 일정 |
| 299 | stalker accelerates within range up to a cap… | 고침 | D — 속도 상한(폭주 없음)을 TUNING 기준 관계로 |
| 310 | ghosted players pass through bodies… | 지움 | 금5 |
| 315 | spitters steer smoothly: no velocity snaps | 고침 | D — 급변 허용치를 속도 대비 비율로 |
| 329 | starting 3 enemy types come at threat 1… | 지움 | 금2 |
| 337 | knockback carries enemies outward while gradually slowing | 남김 | D |
| 354 | launch travel is independent of simulation tick size | 남김 | D |
| 364 | a dash launch interrupts a charge… | 고침 | D — 절대 좌표 대신 순간이동 없음·바깥 이동 |
| 377 | ✖ a charger still accelerates if its recovery outlasts stagger | 지움 | 금2/금3 |
| 393 | spitter … every 3rd attack | 지움 | 금3 |
| 412 | splitter and mite move in repeated short hops | 지움 | 금3 |
| 422 | ✖ a charger knocks each player back once per charge | 고침 | E — 돌진당 넉백 1회, 수치 대신 방향 양수 |
| 443 | ✖ charger gains speed then coasts smoothly into recovery | 고침 | D — 단계 전환 시 속도가 0으로 튀지 않음 |
| 456 | spinner closes the old dead zone… | 지움 | 금3 |
| 468 | enemy blade hits use the enemy and player positions from the same rendered frame | 남김 | C |
| 486 | seenPose interpolates… along the shorter arc | 남김 | C |
| 496 | ✖ enemy orbit swords hit with the blade and grip | 지움 | 금2 |
| 503 | curved enemy sabres use the mirrored pixel blade | 지움 | 금6 |
| 511 | enemy sword-wave collision follows the projectile blade | 지움 | 금6 |
| 520 | swordsaint uses the blade presence and reach from the rendered frame | 고침 | C — 보스 패턴 단정 삭제, 프레임 기준 판정만 |
| 538 | red spit and boomerangs survive a blade… | 지움 | 금3/금5 |
| 549 | splitters coast farther between longer hops | 지움 | 금3 |
| 561 | fusing bomber stays fixed with no contact damage or knockback | 남김 | D |
| 575 | splitter mites dash away… invulnerable | 지움 | 금3 |
| 589 | spinner backs away… | 지움 | 금3 |
| 601 | ✖ stalker pack size grows with threat level | 지움 | 금2 |
| 615 | guardian orbs eat a shot… | 지움 | 금5 |
| 629 | ✖ orb volley refills spent slots… | 지움 | 금5 |
| 653 | reverse gale … exactly three hits | 지움 | 금5 |
| 671 | reverse impact amplifies the shove… | 지움 | 금5 |
| 688 | an orb returns a shot with 반사 and 투사체 폭발 | 지움 | 금5 |
| 697 | 반짝이는 파편 throws shards once per shot | 고침 | E — 한 발당 1회만 남김 |
| 706 | the sword wall stops shots… | 지움 | 금5 |
| 720 | every rushing enemy ignores monster bodies… only while rushing | 남김 | D |
| 735 | ✖ giant main sword knocks enemies away with mass scaling… | 고침 | D — 비율 대신 가벼운 적 > 무거운 적, 고정체 불변 |
| 748 | plain sword knockback never staggers… | 지움 | 금3 |
| 760 | poison puddle applies lingering poisonUntil… | 고침 | E — 고정 시각 대신 poisonUntil 관계, 만료 후 피해 없음 |
| 777 | sword poses hit enemies where the player saw them | 남김 | C |
| 794 | the arc between two attack packets is swept | 남김 | D |
| 803 | a PvE boss holds its threat until both paired bosses die… | 지움 | 대상 외 |
| 828 | ✖ ordinary PvE enemies spawned at threat 5 stay XP-free… | 지움 | 금2 |
| 844 | golden enemies flee along a wall… | 지움 | 금3 |
| 870 | debug jump clears the room… | 지움 | 대상 외 |
| 884 | elite encounters arrive as a pack… | 지움 | 금3 |
| 902 | a tight pack of ordinary enemies spreads out… | 고침 | D — 3배 계수 대신 "퍼진다" |

### bestiary.test.js
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 11 | every new type spawns, acts and survives a long simulated fight without errors | 남김 | D — 위치·장판 시간 유한 |
| 26 | PvP type unlocks stay cumulative… | 지움 | 금2 |
| 37 | PvE boss cycles use matching themes… | 지움 | 금3 |
| 58 | PvE spawns use the current roster… | 지움 | 금2 |
| 75 | ✖ threat scaling: health, damage and spawn rate keep rising | 지움 | 금2 |
| 82 | ✖ a boss spawns once at threat 5… | 지움 | 금3 |
| 91 | ✖ lancer starts its long-range attack… | 지움 | 금3 |
| 126 | elite and big drops visibly rise one tier without changing XP | 고침 | E — 이름 비교 삭제, XP 동일만 |
| 132 | big-enemy projectile size scale is present in the state sent to the client | 남김 | C |
| 140 | each completed PvE boss encounter drops an augment gem for each living participant | 남김 | E/C |
| 161 | server sync heals each gained level once and ignores client bonus counts | 고침 | E — 공식 대신 두 번째 동기화에서 변화 없음·hp ≤ hpmax |
| 171 | sickler telegraphs… | 지움 | 금3 |
| 192 | roller completes three re-aimed launches… | 지움 | 금3 |
| 206 | sickler catches returning sickle… | 지움 | 금3 |
| 225 | shellback blocks frontal sword hits completely… | 고침 | E — 정면 0, 등 뒤 hp 감소 관계 |
| 234 | skeleton falls to a core first… | 고침 | E — 시각 리터럴 대신 phaseUntil 관계 |
| 246 | skeleton reassembles at half health… | 지움 | 금3 |
| 253 | parts pay nothing and collapse with their owner | 남김 | E |
| 265 | herald reinforcements… | 지움 | 금3 |
| 276 | seeds become traps… frost slows | 지움 | 금5 |
| 287 | roller wheel cannot be batted… | 지움 | 금3/금5 |
| 296 | centipede segments share the head health, once per blade pass | 남김 | E |
| 306 | ✖ centipede segments maintain fixed chain spacing and bend limit… | 고침 | D — 추격·돌진·접촉 후에도 링크 연결이 유지되고 간격이 양수·유한 |
| 332 | ✖ all types are known to the spawner and have sane stats | 고침 | E — 체력·반경 양수·유한 (새 타입에 맞게) |
| 340 | ✖ shellback moves faster and bashes… | 지움 | 금3 |
| 354 | mender continuously heals up to 3 allies | 지움 | 금3 |
| 363 | broodmother lays 2-3 eggs… seeder traps bypass i-frames | 고침 | E — 알 개수 삭제, 두 함정 피해 각각 적용 |
| 375 | leech is invulnerable while lunging… | 고침 | E — 시각 리터럴 대신 SOURCE_IFRAMES 관계 |
| 392 | balloon pops balloons… snail slows 50% | 고침 | E — 본체 피해 차단만 |
| 414 | masker spawns 2 invulnerable decoys sharing HP… | 고침 | E — HP 공유만 |
| 427 | warden warns… gatekeeper closer twin deflects spin | 고침 | E — 방패가 피해를 막음만 |
| 448 | duelist cycles through sword techniques… | 고침 | C — 상태 필드 존재만 |
| 465 | ✖ alchemist fires 6-potion bursts; swordsaint…; rootcrown… | 고침 | E — "보스 사망 시 소환물·장판 정리" 블록만 분리해 남김 |
| 531 | forge exposes heat and stormray fires seven feathers… | 고침 | C — 스냅샷 heat 필드만 |
| 552 | destroying the resonance bell cancels its three rings… | 고침 | E — 파괴 뒤 링 장판 제거만 |
| 566 | ✖ twin gatekeepers are a boss encounter and award the boss buff only after both die | 고침 | E — 둘 다 죽은 뒤 한 번만 |
| 587 | a same-type pack… staggered times | 지움 | 금3 |
| 597 | far chasers curve in… | 지움 | 금3 |
| 605 | ✖ PvE enemy spawns and boss parts use the strength curve… | 지움 | 금2 |
| 620 | ✖ swordsaint telegraphs one pass-through dash… | 고침 | E — 접촉당 피해·넉백 1회만 |
| 658 | swordsaint spins … five-way fan | 지움 | 금3 |
| 699 | a PvE boss start flags field orbs for vacuum… | 지움 | 대상 외 |
| 710 | a PvE boss closes the field into a ring that holds enemies until the boss dies | 고침 | D — 수치 삭제, 보스 생존 중 내부 유지·사망 후 제거 |
| 724 | swordsaint slam wave reaches the arena edge… | 지움 | 금3 |
| 732 | ✖ swordsaint slam hits a fan around each blade… | 지움 | 금3 |
| 755 | wheel hit slows the player | 지움 | 금5 |
| 761 | exhaust stops dashes… | 지움 | 금5 |
| 768 | big variants are marked, stronger and pay more xp | 지움 | 금2 |
| 777 | ✖ forge cycles anvil → sparks → scrap… | 지움 | 금3 |
| 799 | a batted scrap shot heats and staggers the forge | 지움 | 금5 |
| 814 | forge answers distance with mortar… | 지움 | 금3 |
| 829 | forge turrets and the swinging vent only appear below half health | 고침 | C — 서버 전용 `ventHazard`가 스냅샷에 실리지 않음만 |
| 843 | a fleeing player is chased and shelled… | 지움 | 금3 |
| 863 | theme elites… | 지움 | 금3/금5 |
| 883 | theme monsters: pendulum fan, valve knight… | 고침 | E — 밸브 기사 정면 피해 0·등 뒤 피해만 남김 |

### expansion.test.js
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 11 | ✖ war banner strengthens attacks… | 지움 | 금5 |
| 26 | skill, spell and augment catalogs have unique ids and valid prerequisites | 남김 | C — 공유 카탈로그 무결성 |
| 35 | crescent rides on dash… | 지움 | 금5 |
| 45 | ✖ delayed areas arm on time, ticking areas tick, statuses slow or root | 고침 | E — 기폭 전 피해 0, 틱당 1회 |
| 55 | saw throw … seven hits | 지움 | 금5 |
| 80 | parry stance … 90% | 지움 | 금2/금5 |
| 91 | oath augment keeps 1 health after a lethal hit… | 고침 | E — hp ≥ 1, 회복 1회분 |
| 100 | shields and heals come back on the attack response | 고침 | E — 회복 합계 = 1회분 |
| 108 | ✖ king's march blades are only accepted while the periodic augment is active | 고침 | C — 비활성·미보유 시 무피해만 |
| 118 | exclusive and combo augments need their skills equipped… | 지움 | 금5 |
| 130 | patched specs do not mutate the table | 남김 | C |
| 135 | life anchor drops below 40%… | 지움 | 금5 |
| 147 | life anchor appears as a timed cosmetic marker… | 지움 | 금4 |
| 160 | xQ01 cuts reverse cooldown by 7.5% | 지움 | 금2 |
| 167 | ✖ lab feedback batch: crossScar aim, xQ05/… | 지움 | 금5 |
| 183 | skill area snapshots retain charge age and tick spacing | 고침 | C — 필드와 서버 타이머의 관계 |
| 192 | echoArt and timeSplitter snapshots expose echo metadata… | 고침 | C — 필드 존재만 |
| 207 | the top of the roll is transcendent at any level | 지움 | 대상 외 |
| 217 | dash augments: afterimage echo… | 지움 | 금5 |
| 231 | ✖ sword wall emerges from the caster… | 지움 | 금2/금5 |
| 240 | ✖ 두 겹 검벽 uses two server charges… | 지움 | 금5 |
| 251 | ✖ spell and skill hooks: time shell… | 지움 | 금5 |
| 260 | storm trail picked while already ghosted… | 지움 | 금5 |
| 271 | periodic augments: gravity well… | 지움 | 금5 |
| 280 | ✖ thorn cloak cuts one hit by 50%… | 지움 | 금2/금5 |
| 287 | ✖ magnet leap lands once per turret with a shove | 고침 | E — 포탑당 1회만 |
| 295 | magnet leap cuts enemies on the path… | 지움 | 금5 |
| 303 | ✖ xW01 giantBack deals 150%… | 지움 | 금2 |
| 312 | endlessDance refunds 1s… | 지움 | 금5 |
| 323 | mirrorGuard… concaveMirror 200% | 지움 | 금2/금5 |
| 340 | deadlyReflect is offered with… | 지움 | 대상 외 |
| 346 | ✖ healToHarm grants 140%… | 지움 | 금2/금5 |
| 362 | ✖ sanctuary 15% DR, timeShell 50%… | 지움 | 금2/금5 |
| 381 | vampLord converts half of overheal into a shield up to 12% | 고침 | E — 보호막 증가 ≤ 초과 회복, 상한 이하 |
| 396 | rainbowKing … every 77 hits | 지움 | 금2/금5 |
| 409 | 변칙 포식 absorbs each variant once… | 고침 | E — 같은 개체 중복 흡수 없음만 |

### augments.test.js
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 7 | tip and knockback affect server-confirmed damage… | 지움 | 금5/금2 |
| 11 | weight pushes each enemy independently… | 지움 | 금5 |
| 29 | ✖ heavy critical chance is rolled once per sword strike | 고침 | E — 굴림 1회 소비만 |
| 38 | reversal bonus applies to five hits… | 지움 | 금2/금5 |
| 45 | the server applies 팽이 charge and 회오리 베기… | 지움 | 금5 |
| 58 | ✖ ignite burns targets hit by whirl, reverse and thrust | 지움 | 금5 |
| 69 | shockwave hits nearby targets and loot grants shield… | 지움 | 금5/금2 |
| 74 | selection keeps the room but pauses attacks and AI against that player | 남김 | A |
| 80 | variant taming keeps three owner-bound allies… | 지움 | 금5/금2 |
| 107 | offers are one rarity, OFFER_TOTAL distinct choices… | 지움 | 대상 외 |
| 131 | thorns cut body hits by 80%… | 지움 | 금2/금5 |
| 147 | upgrade prerequisites and the sword critical threshold… | 지움 | 금5 |
| 161 | ✖ critical conversion … without doubling the sword chance | 고침 | E — 두 번 굴리지 않음만 |
| 177 | thorn bastion replaces the return damage… | 지움 | 금5/금2 |
| 189 | stacked augments respect pick limits… | 지움 | 금2/금5 |
| 209 | ✖ tip bonus also applies to extra swords | 지움 | 금5 |
| 216 | ✖ extra blades need their augment; nova bursts are gone | 지움 | 금5 |
| 223 | revised augments: corpse bomb… | 지움 | 금5/금2 |
| 237 | ✖ new augments: first beat, debt… | 지움 | 금5/금2 |
| 254 | wildfire jumps to the two nearest enemies within 220 | 지움 | 금5/금2 |
| 264 | berserk tiers, glass cannon… | 지움 | 금2/금5 |
| 277 | ✖ crit augments, guillotine, brink and gravity rework | 지움 | 금2/금5 |
| 302 | critChain … critShock 4s | 지움 | 금5/금2 |
| 323 | 피의 치명 heals … only when a critical hit kills | 지움 | 금5 |
| 331 | pierce increases thrust damage by 25%… | 지움 | 금2 |
| 344 | ✖ vampire and smallWin heal percentages… | 지움 | 금2/금5 |
| 360 | ✖ 확정된 일격 counts sword hits… | 지움 | 금5/금2 |
| 368 | 과잉 살상 splits the overflow once… | 고침 | E — 분배 합 = 초과분, 1회만 |

### skills.test.js (백엔드)
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 9 | early offers reduce rare tier odds… | 지움 | 금2 |
| 27 | long-run tier shares match the plan targets | 지움 | 금2 |
| 37 | every level-up gives an augment pick | 지움 | 금2 |
| 45 | ✖ an offer always shows OFFER_TOTAL cards… | 지움 | 대상 외 |
| 63 | skill augments are offered only to players who brought that skill | 지움 | 대상 외 |
| 72 | skill blades only count for players who brought the skill | 지움 | 대상 외 |
| 83 | dash slash hits harder and launches the enemy | 지움 | 금2/금5 |
| 89 | dash movement hits on both sides at the landing slash width | 고침 | D — 피해값 삭제, 양쪽 적중·바깥 미적중만 |
| 104 | slam needs the skill… two aftershocks… | 지움 | 금5/금2 |
| 120 | ignite burns struck enemies each second… | 지움 | 금5 |
| 132 | ✖ exhaust slows nearby enemies… smite… | 지움 | 금5/금2 |
| 142 | ✖ prismatics: storm blades… | 지움 | 금5/금2 |
| 167 | turret skills use turretCommand skillPower… | 지움 | 금2/금5 |
| 182 | without 분신 지휘 a turret only swings its own sword | 지움 | 금5 |
| 198 | ✖ two turrets slam and aftershock independently… | 지움 | 금5 |
| 216 | thrust hits the same tip target once on each leg… | 고침 | E — 다리당 1회만, 피해·기절 수치 삭제 |
| 227 | a missed thrust leg does not consume its hit… | 남김 | G |
| 235 | dash grants server immunity … 400ms | 지움 | 금2 |
| 244 | ✖ slam reaches farther, interrupts a charger… | 지움 | 금5/금2 |
| 252 | ✖ turret main swords inherit tip… | 지움 | 금2/금5 |
| 260 | ✖ turret copies cast expansion skills… | 지움 | 금5 |
| 270 | offer sizes follow the combined kit… | 지움 | 금2 |
| 305 | ✖ skill slot augments retain their caps… stop at three | 지움 | 금2 |

### collisions.test.js
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 6 | collision world passes its arena mode to shared body bounds | 고침 | D — 좌표 대신 각 모드 경계 안 |
| 16 | colliding stalkers keep moving together and cannot swap sides | 남김 | D |
| 32 | shared contact gap respects rushes… | 고침 | D — 정확한 gap 대신 겹침 없음 |
| 48 | player prediction preserves the augment gap… | 고침 | C — 예측과 서버가 같은 규칙 |
| 60 | lancer is non-solid during dash on server and client… | 고침 | C — 서버·예측 일치만 |
| 92 | lancer dash crossing does not create a contact sweep… | 남김 | D |
| 104 | contact events carry the enemy knockback direction away from the player | 남김 | D |
| 114 | ✖ thorns reduce only player contact knockback… | 지움 | 금2/금5 |
| 132 | glancing collisions still report contact… | 남김 | D |

### 나머지 백엔드
| 파일:줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| easyMode:19 | 쫄보 모드 gives 1.5x max HP | 지움 | 금2 |
| easyMode:28 | 쫄보 모드 cannot inflate HP beyond its own max | 고침 | E — hp ≤ 서버 hpmax |
| easyMode:34 | ✖ 쫄보 모드 arenas spawn enemies with half HP | 지움 | 금2 |
| easyMode:45 | an easy PvE player gets an easy arena | 지움 | 금2 |
| lab:12 | augment idea review persists… | 지움 | 대상 외 |
| lab:29 | lab lists every non-part enemy type | 지움 | 대상 외 |
| lab:37 | each lab type simulates its own enemy and the dummy never dies | 고침 | D — 좌표 유한만 |
| lab:50 | lab simulations stay separate and reset… | 지움 | 대상 외 |
| lab:59 | playable lab step uses user position/poses… | 지움 | 금5 |
| lab:72 | a lagging tab resumes from now instead of replaying | 지움 | 대상 외 (Lab 전용) |
| lab:79 | notes save, update status and delete on empty text | 지움 | 대상 외 |
| lab:93 | codex training ground carries the kit… | 지움 | 금5/금2 |
| lab:120 | codex step casts expansion skills… | 지움 | 금5 |
| lab:133 | Lab accepts repeated skill casts… without server cooldowns | 지움 | 대상 외 |
| lab:152 | normal arenas enforce skill cooldowns even if the player submits noCooldown | 남김 | G — 일반 전투에 Lab 무쿨이 새지 않음 |
| lab:163 | skill feedback writes keep the shared file shape | 지움 | 대상 외 |
| lab:177 | sessions isolate concurrent lab tabs… | 지움 | 대상 외 |
| lab:205 | writeDescription rewrites the named entry… | 지움 | 금1 |
| lab:214 | renaming an entry keeps tooltip and coefficient edits scoped | 지움 | 대상 외 |
| lab:230 | coefficients come from the item literal… | 지움 | 대상 외 |
| lab:240 | nested skill coefficients retain angle units… | 지움 | 대상 외 |
| lab:253 | enemy stat edits only replace the requested field | 지움 | 대상 외 |
| leash:6 | far stragglers warp to a fair distance | 지움 | 금3 (파일 삭제) |
| leash:20 | a moving player gets stragglers warped ahead | 지움 | 금3 (파일 삭제) |
| looks:14 | every look named in zone creation code is registered in LOOKS | 남김 | C |
| looks:30 | a zone without a look fails the snapshot… | 남김 | C |
| looks:44 | zones created by every augment… carry a registered look | 남김 | C |
| multiplayer:25 | player records are always PvE and the augment picker pauses them | 고침 | A — `choosingAugment` 유지만 |
| multiplayer:66 | a dropped socket keeps its player through the grace period… | 남김 | G |
| multiplayer:91 | a client the server forgot is told to rejoin and keeps its progress | 남김 | B/G |
| multiplayer:112 | socket and HTTP joins reject PvP and PvE snapshots are per player | 고침 | C — 오류 문구 삭제, 스냅샷 본인만 |
| multiplayer:151 | over a real socket each tick delivers the shared state and the private record | 남김 | C |
| multiplayer:176 | a boss reward is gold or better and shown before a waiting level reward | 고침 | C — 등급 단정 삭제, 보스 보상 우선·레벨 보상 복귀만 |
| playLog:12 | samples once per second… | 지움 | 대상 외 |
| playLog:40 | low HP opens a danger window… | 지움 | 대상 외 |
| playLog:56 | run timing excludes repeated and still-open pauses | 고침 | A — dps 수치 삭제, 일시정지 시간 제외만 |
| playLog:85 | very short runs without samples are not written… | 지움 | 대상 외 |
| playLog:96 | pause memos go into the run timeline… | 지움 | 대상 외 |
| playLog:110 | memo screenshots are written to shots/… | 지움 | 대상 외 |
| realtime:19 | itemdb seeds 1000 unique items… single-item diffs | 고침 | C — 개수 삭제, 단일 diff만 |
| realtime:34 | in-memory progression preserves physics ledger corrections… | 고침 | D/E — 보정·피해 전후 차이 관계만 |
| realtime:106 | shield break is reported only when damage depletes a live shield | 남김 | E |
| realtime:128 | runtime tick broadcasts only each socket player's private PvE arena state | 남김 | C |
| realtime:163 | a player killed on the server still receives the final hp=0 record | 남김 | C |
| realtime:182 | enemy snapshots leave server-only AI fields behind and round floats | 남김 | C |
| realtime:195 | burn snapshots preserve the visual timer… | 남김 | C |
| realtime:210 | runtime handleAttack applies heal/shield outcomes… | 고침 | E — 공식 삭제, 반영 1회·record 일치 |
| realtime:224 | tutorial reverse casts emit four wind blades and return the completed step | 고침 | B — 개수 삭제, 단계 진행만 |
| realtime:242 | back-to-back attacks 50ms apart both register hits | 남김 | G |
| realtime:260 | lag compensation hits a fast enemy using its recorded position | 남김 | G |
| realtime:276 | snapshot omits unused enemy fields and default values | 남김 | C |
| realtime:293 | ✖ runtime skips lobby sockets and filters out-of-range non-boss enemies | 고침 | C — 새 동작에 맞춰 범위 필터 관계로 |
| realtime:331 | forgotten-player rejoin restores boss choice progress… | 남김 | B |
| synergyBatch29:9/36/58/79 | (4개) | 지움 | 금2/금5 (파일 삭제) |
| teleport:6 | a shroom teleport bumps warp so clients snap… | 남김 | C |
| src/object:6 | backend player bounds follow the active mode | 남김 | D |
| src/object:14 | backend level-ups heal per gained level within the cap and do not revive | 고침 | E — 리터럴 대신 hp ≤ hpmax, 사망은 0 유지 |
| src/supervisor:6 | only backend source and shared frontend modules trigger a restart | 지움 | 대상 외 |
| src/supervisor:17 | restart waits for a pending change and an empty, reachable arena | 남김 | G — 접속 중 재시작으로 플레이어가 지워지지 않음 |

---

## 프런트 `frontend/src/`

### 화면 컴포넌트
| 파일:줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| App:46 | a blank name joins half a second after both swords land… | 지움 | 대상 외/금1 |
| App:88 | the 쫄보 모드 toggle joins in easy mode and is remembered | 고침 | B/C — DOM 동일성 검사 삭제 |
| App:113 | ✖ keeps the PvE join form available when the backend rejects entry | 고침 | G — alert 문구 대신 존재만 |
| App:127 | ✖ T (ㅅ) opens a memo with a screenshot on the augment screen without changing the pause | 고침 | F/A — 새 화면 구조에 맞게 역할·라벨로 |
| App:149 | T during PvE play pauses for feedback and resumes after closing it | 남김 | A/F |
| App:163 | ✖ Esc opens the pause menu with spell settings and keeps feedback separate | 고침 | A/F — 역할·라벨로 |
| App:189 | a completed tutorial can be restarted from lobby settings | 고침 | B — 애니메이션 목 삭제, makePlayer 호출만 |
| App:221 | ✖ first entry teaches scripted picks and completes after the level-five demonstration | 고침 | B — 문구·클래스 대신 단계 전환·역할 |
| AugmentPicker:6 | tutorial alternatives cannot be picked by pointer or number key | 남김 | F/B |
| AugmentPicker:22 | effect details open without selecting the augment | 고침 | F — tagName 검사 삭제 |
| AugmentPicker:37 | ✖ shows the offered rarity with three cards, picks one, and rerolls a single card once | 고침 | F/E — 문구·클래스 삭제, 선택·다시 뽑기 1회만 |
| AugmentPicker:66 | ✖ without a pending pick it lists owned augments only | 지움 | 금1 |
| AugmentPicker:72 | ✖ a card this build does not know still shows and can be picked | 고침 | C — 역할로 찾기 |
| AugmentPicker:80 | ✖ arrow keys held for movement do not scroll the panel | 고침 | F — 새 구조에 맞게(동작 검사는 그대로) |
| AugmentPicker:85 | while choosing, owned augments collapse into chips with stack counts | 지움 | 금4 |
| AugmentPicker:97 | a second tap closes a mobile synergy detail… | 고침 | F — role region으로 |
| AugmentPicker:108 | a boss reward offer is titled as a boss kill reward | 지움 | 금1 |
| AugmentPicker:113 | lists augments and skill acquisitions in offer order and picks them by number | 고침 | F — Digit 코드 선택만, 문구·클래스 삭제 |
| CodexLab:46 | ✖ catalog covers every skill, spell and augment in its own section | 지움 | 대상 외 |
| CodexLab:54 | ✖ scenarios equip the needed kit… | 지움 | 금5/금2 |
| CodexLab:82 | Lab header switches between tabs and keeps the tab in the URL | 지움 | 금1/대상 외 |
| CodexLab:95 | opening an augment runs its training ground… | 고침 | C — 요청 형식만, 문구·수치 삭제 |
| CodexLab:112 | spell keys cast by physical code even with Korean characters (ㅇ on KeyD) | 남김 | F |
| CodexLab:127 | ✖ touch training controls can manually cast the equipped skills and server spells | 고침 | C/F — 터치 주문 시전 요청의 spellCasts만 |
| CodexLab:140 | ✖ augment training setup and stats open over the map… | 지움 | 금4 |
| CodexLab:162 | stackable augments let the user adjust stacks… | 고침 | C — 문구 대신 payload 길이 |
| CodexLab:203 | Lab header stays visible in fullscreen view… | 지움 | 금4 |
| CodexLab:218 | ✖ Cmd+arrow while typing feedback commits the text… | 고침 | F/C — 새 구조에 맞게 |
| CodexLab:232 | augments regroup by skill… | 지움 | 금4/금1 |
| CodexLab:247 | release mode shows read-only descriptions… | 지움 | 금4 |
| ControlsTutorial:10 | explains keyboard movement and how to cast Ignite | 고침 | B — 문구 대신 단계 전환 |
| ControlsTutorial:17 | ✖ explains unranked continuation and offers a fresh start | 고침 | B — dialog·버튼 역할만 |
| ControlsTutorial:26 | shows the %s touch movement instruction (each) | 지움 | 금1 |
| ControlsTutorial:36 | the seen flag is stored in a cookie and localStorage | 남김 | B |
| EnemyLab:36 | the monster description stays a single editable row… | 지움 | 금1/금6 |
| EnemyLab:62 | Cmd + Arrow keys switch enemies even in playable mode… | 고침 | F — 선택된 적의 식별자 변화와 텍스트 입력 중 포커스 유지 |
| EnemyLab:99 | Cmd+= opens the idea memo from inside a field (Korean layout too)… | 남김 | F/C |
| EnemyLab:114 | Esc closes the open idea box first… | 남김 | F |
| EnemyLab:126 | monster stats save on Enter and Escape cancels… | 고침 | F/C — 기본값 리터럴 대신 이전 값 비교 |
| EnemyLab:149 | monster grid groups enemies under boss themes… | 지움 | 금4 |
| EnemyLab:159 | release mode hides dev tools… | 지움 | 금4 |
| Loadout:6 | swapping a skill that sits on another key trades the two keys | 고침 | C — 배열 대신 중복 없음·대상 키 |
| Loadout:13 | saved loadouts are validated when read back | 남김 | B/C |
| Minimap:4 | minimap maps the PvE walls and centre onto its pixel grid | 지움 | 금2/금6 (파일 삭제) |
| PauseMemo:8 | typed memo is saved with ESC and then the game resumes | 남김 | A/B |
| PauseMemo:20 | ✖ the ESC pause screen lists the augments the player has chosen | 지움 | 금1/금5 |
| PauseMemo:30 | ESC with an empty memo just resumes; a failed save keeps the draft and stays paused | 고침 | A — 문구 대신 role status |
| PauseMemo:47 | selected augment chips are saved as pickedAugments | 남김 | C |
| PauseMemo:60 | ✖ the screenshot taken when the memo opened is attached unless unchecked | 고침 | C/B — payload만 |
| PauseMemo:76 | the pause menu closes on Esc | 남김 | A |
| SkillBar:6 | ✖ skills are passive tiles and spells keep their manual cast buttons | 고침 | F/C — 클릭 → onActivate('KeyD')만 |
| SkillBar:26 | skill and spell descriptions include cooldown details on hover and keyboard focus | 고침 | F — 문구 대신 설명 연결 존재 |
| SkillIcon:18/27 | (2개) | 지움 | 금6/대상 외 (파일 삭제) |
| TouchControls:65 | computeJoystickVector applies deadzone, clamps knob radius… | 고침 | D — 반경 이하·유한만 |
| TouchControls:79 | TouchJoystick tracks a single active pointer… | 남김 | F/D |
| TouchControls:103 | touch skill and spell controls expose their full descriptions… | 고침 | F — 문구 삭제 |
| TouchControls:112 | sortByAutoCast preserves relative order… | 지움 | 대상 외 |
| TouchControls:118 | frameUpdate accepts diagonal analog joystick input and keeps facing normalized | 고침 | D — 방향 길이 1 관계 |
| TouchControls:130 | practice target takes one hit per marker… | 고침 | E/B — HP 리터럴 대신 "1 줄거나 그대로" |
| TouchControls:172 | arenaZoom keeps desktop at 1 and zooms out on phone viewports | 지움 | 금2 |
| TouchControls:178 | TouchControls marks auto-cast spells on their buttons… | 고침 | F/C — 클릭 → 시전 호출만 |
| TouchControls:197 | nextAutoCastCodes always casts skills when an enemy is in reach… | 남김 | A/C |
| TouchControls:214 | the tutorial waits through the thrust return before showing its confirmation | 남김 | B |
| input:2 | arrows prevent scrolling, blur clears movement… | 남김 | F |
| input:14 | Korean character and composing events still activate the physical D/F spell keys once… | 남김 | F |
| levelUpMenu:14/24/76 | 레벨업 선택창 예약·재예약·연기 없음 (3개) | 고침 | A — 'Lv. n' 인자 → `expect.anything()` |
| levelUpMenu:31 | XP without a level-up does not emit the level-up effect | 고침 | A — 이펙트 검사 삭제, 예약 없음만 |
| levelUpMenu:38 | pulls experience crystals with scent and multiplies both XP bonuses | 고침 | D/E — 배율 대신 범위 관계·1회 획득 |
| levelUpMenu:85 | the picker pauses when it opens and resumes when it closes | 남김 | A |
| levelUpMenu:95 | guided picks wait for the basic kill, first pickup or real ignite spread | 고침 | B — 경계 리터럴 대신 전/후 관계 |
| levelUpMenu:126 | game and Lab route bleed before critical… | 지움 | 금6 |
| levelUpMenu:140 | burst and blocked hits retain priority; heal effects throttle | 지움 | 금6 |
| updates:8 | only a different main bundle counts as a newer build | 지움 | 대상 외 |
| updates:18 | when a run ends on an old build, reload and keep the run summary | 남김 | B |
| progression:4 | ✖ giant, rotation and reach augmentations modify the real weapon envelope | 지움 | 금5/금2 |
| progression:10 | shield absorption and immortal are real defenses; last stand triggers once | 고침 | E — 리터럴 대신 전후 관계, 1회만 |

### 공유·물리·동기화 모듈
| 파일:줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| bossRing:5 | the boss ring holds the player inside… | 고침 | D — `ring.r - body.r` 관계로 |
| bossRing:15 | inside the ring, or with no ring, nothing changes | 남김 | D |
| bossRing:22 | the rounded gate protects an inner pillar from a swept movement | 고침 | D — 관통 없음 관계로 |
| bossRing:32 | a destroyed cocoon is passable until it regrows | 고침 | D — 장애물 가장자리 기준 |
| bodyPhysics:4 | body separation keeps the pve default and applies pvp arena bounds | 남김 | D |
| bodyPhysics:15 | player prediction infers mode-specific bounds | 고침 | D — `worldLimit(mode) - r` 관계 |
| bodyPhysics:26 | player prediction keeps sideways movement after a swept enemy contact | 남김 | D |
| bodyPhysics:38 | player contact extends farther vertically than horizontally | 지움 | 금2 |
| bodyPhysics:45 | overlap resolution uses the arena edge… | 고침 | D — 겹침 해소 후 `dist ≥ r1+r2` |
| hazardGeometry:3 | hazard shapes: line, cone and a ring with a safe gap | 지움 | 금5 |
| hazardGeometry:15 | frost slows without stacking, magnets do not add up… | 남김 | D/E |
| hazardAnimation:3/11/16 | (3개) | 지움 | 금6 (파일 삭제) |
| effectAnimation:2/10 | (2개) | 지움 | 금6 (파일 삭제) |
| mapdraw:38 | ✖ ignite glows as orange neon… | 지움 | 금5/금6 (파일 삭제) |
| mapdraw:59 | ✖ rainbow blades reuse a bounded set of sprite tints… | 지움 | 금6 (파일 삭제) |
| mapSync:25 | compactPlayerSync strips heavy local-only fields | 남김 | C |
| mapSync:41 | compactPlayerSync omits false flags and attackEnemies runs at 30 Hz | 고침 | C — 간격 상수 기준 차단·허용 관계 |
| mapSync:60 | MapState applies items:init and incremental items:patch in place | 남김 | C |
| mapSync:76 | player sync stamps the position with the timestamp used for drawing | 남김 | C |
| mapSync:86 | delayed hazard packets preserve the countdown on the arena clock | 남김 | A/C |
| mapSync:95 | MapState streams player:sync and enemy:attack… preserves pending level-up HP | 고침 | C/E — 주기 수치 대신 "간격 ≥ 최소" |
| mapSync:147 | server boss choices schedule the picker once and never enter client sync payloads | 남김 | B/E |
| mapSync:157 | stale snapshots preserve wound recovery from a locally predicted level-up | 고침 | E — 리터럴 대신 적용 전후 같음 |
| mapSync:165 | forgotten-player rejoin carries earned boss choices… | 남김 | B |
| defenseFx:7 | lab damage breaks an active shield once and spills nothing into health | 남김 | E |
| defenseFx:18 | ✖ parry cannot be cast; the server trigger shows the counter window… | 고침 | F/E — 문구·캔버스 검사 삭제, 시전 불가·상태 전이만 |
| defenseFx:38 | %s visibly activates and repeats before its normal cooldown (each) | 고침 | F — 표시 검사 삭제, 재시전 가능만 |
| reverseAfterimage:2/12 | (2개) | 지움 | 금6 (파일 삭제) |
| physicsLedger:5 | knockback from the fast poll applies once and a stale sync row is ignored | 남김 | D/E |
| skillIconOutline:13/25/35/47 | (4개) | 지움 | 금6 (파일 삭제) |
| skillZoneFx:15 | charge timing is stable across snapshots… | 고침 | A — 리터럴 대신 같은 입력 같은 결과, 0~1 범위 |
| skillZoneFx:21/28/42/45/55/80 | ✖(28, 55) 렌더 가시성·캔버스 기하 6개 | 지움 | 금6 |
| labScene:14/34/55/70/99 | (5개) | 지움 | 금6 (파일 삭제) |
| shared-modules:12 | finds the shared CommonJS modules | 남김 | C/G |
| shared-modules:15 | %s needs no Babel helpers in production (each) | 남김 | C/G — 공유 CJS 문법 제한 |
| knockPrediction:7 | a new enemy contact knocks the player back at once, matching the server formula | 남김 | D |
| knockPrediction:17 | thorns and thorn bastion scale only predicted body-contact knockback | 지움 | 금5 |
| knockPrediction:28 | the matching server knockback is skipped, an unpredicted one is kept | 남김 | D/E |
| knockPrediction:35 | after the server knocked first, touching the same enemy does not knock again | 남김 | E |
| knockPrediction:42 | fusing bombers, other players and a paused game are not predicted | 남김 | A/D |
| motion:3 | positions and swords interpolate between snapshots… | 지움 | 금6 |
| motion:10 | packet gaps extrapolate only 100ms and clearing removes stale enemies | 남김 | D |
| motion:16 | charge telegraph shrinks to a fixed destination… | 지움 | 금6 |
| motion:25 | charge extrapolation stops at its destination… | 고침 | D — 목표점을 넘지 않음만 |
| motion:31 | bomber fuseLeft and spitter aim interpolate… | 지움 | 금6 |
| motion:41 | stampAt reports the server time of what is on screen | 남김 | C |
| motion:51 | a leash warp snaps to the new spot instead of sliding | 남김 | D |
| motion:63 | bursty mobile delivery still moves enemies at an even pace | 고침 | D — 리터럴 대신 프레임 이동량 대비 |
| object:5 | player bounds follow the active game mode | 남김 | D |
| object:13 | level-ups grant extra healing… within the health cap | 고침 | E — hp 증가·상한 이하·사망 0 |
| shots:2 | known shots keep their own smooth path… | 고침 | C — 리터럴 대신 vx×시간 |
| shots:13 | shots stop while the server holds them still (augment choice) and resume after | 남김 | A |
| shots:23 | mergeShots retains ended shots during interpolation delay… | 남김 | C/A |

### skills.test.js (프런트)
| 줄 | 테스트 | 판정 | 근거 |
| --- | --- | --- | --- |
| 8 | reversal persists, cooldown prevents repeated toggles | 고침 | F/E — 쿨다운 상태 기준으로 |
| 17 | reversal sends a cast for the tutorial wind blade reward | 남김 | G/B — cce147e8에서 고친 버그 |
| 24 | giant and haste stack and expire without permanently changing the weapon | 남김 | A — 만료 뒤 원상 복귀 |
| 31 | thrust locks the sword against movement changes… | 지움 | 금5 |
| 47 | HUD snapshots distinguish instant cast, cooldown, and ready… | 고침 | C — 리터럴 대신 증강 쿨 < 기본 쿨 |
| 56 | Q whips one full turn in the reversed direction… | 지움 | 금5 |
| 65 | ✖ 팽이 charges to 1.5x spin and damage… | 지움 | 금5/금2 |
| 79 | 회오리 베기 extends the reverse swing… | 지움 | 금5/금2 |
| 92 | 질주 칼날 adds +50% blade length… | 지움 | 금5/금2 |
| 109 | 첫 박자 swells the blade… | 지움 | 금5/금2 |
| 122 | 쌍검 reduces both swords to 75%… restores on expiry | 고침 | A — 배율 삭제, 만료 뒤 원상 복귀만 |
| 137 | 검 포탑 deals full power… 75% | 지움 | 금5/금2 |
| 147 | skills follow the loadout: any skill on any key, state keyed by skill id | 고침 | F/C — 순서 목록 삭제, 키→id·`skill:<id>` 형식만 |
| 157 | dash lunges along the facing direction… | 지움 | 금5 |
| 177 | turret stands where it was placed… | 지움 | 금5 |
| 193 | extra swords share the circle evenly | 지움 | 금6 |
| 202 | turrets copy the player sword, including giant size | 지움 | 금5 |
| 209 | turret thrust locks its own sword angle… | 지움 | 금5 |
| 219 | without 분신 지휘 a turret swings only its own sword… | 지움 | 금5 |
| 229 | turrets cast twin blade and boomerang from their own fixed position | 지움 | 금5 |
| 244 | two turrets copy slam, expire independently and never recursively summon | 고침 | A/G — 독립 만료·재귀 소환 없음만 |
| 269 | rapid slam casts each leave two aftershocks… | 지움 | 금5 |
| 278 | ✖ noCooldown skips skill and spell cooldowns… | 고침 | E — 충전량 NaN 없음만 |
| 303 | dash invulnerability ends on time and thrust poses identify both attack legs | 고침 | A — 무적 만료만 |
| 312 | chain trims at most 80% of what is left after the spin-up ends | 고침 | E — 환급이 예산 이하·두 번째 환급 없음 |
| 323 | bloodlust kills refresh every stack… | 지움 | 금5/금2 |
| 329 | reverse scales with spin speed, xR01…, xR02… | 지움 | 금5/금2 |
| 343 | solo pause freezes cooldowns, active buffs and charge recovery across resume | 남김 | A |
| 357 | pause shifts expansion charge, recast and turret timers but not durations or positions | 남김 | A |
| 366 | 역회전 베기 is blocked while the boomerang is out… | 지움 | 금5 |

---

## 정리 결과

| | 정리 전 실행 | 삭제 | 기존 유지 | 신규 | 정리 후 실행 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 백엔드 | 279 | 167 | 112 | 1 | 113 |
| 프런트 | 194 | 75 | 119 | 0 | 119 |

프런트에서는 `test.each`를 포함해 실행된 개별 사례를 기준으로 셌다. 선언 기준으로는 178개 중 73개가 삭제됐다.

### 남긴 불변식

- **A** · 일시정지를 해제하면 쿨타임과 탄환이 다시 진행한다. 모두 증강을 고르는 동안 적의 화상·출혈·기절·둔화, 스킬 장판, 렌더 장판, 위험 장판과 탄환의 시계가 멈춘다. `pause.test.js`는 재개 후 스킬 장판 시간이 다시 줄어드는 것까지 확인한다.
- **B** · 설정과 로드아웃을 복원한다. 튜토리얼 완료 후 같은 런에서 이어갈 수 있고, 재접속으로 이미 얻은 진행 상태와 보스 보상 선택을 잃지 않는다.
- **C** · 스냅샷과 요청에 위치, 시각, 상태 및 입력에 필요한 필드를 담는다. 서버가 소유한 보상이나 기술을 클라이언트 요청만으로 만들 수 없다.
- **D** · 이동·충돌·넉백 좌표가 유한하며 경계와 목표점을 넘지 않는다. 예측 넉백과 서버 보정을 같은 접촉에 중복 적용하지 않는다.
- **E** · 같은 타격·접촉·회복·보상이 중복 적용되지 않는다. 방어·회복 결과가 체력과 보호막 상한을 지킨다.
- **F** · 한글 자판에서도 물리 키와 터치로 입력할 수 있고 대화상자를 닫거나 항목을 이동할 때 필요한 포커스 동작을 지킨다.
- **G** · 지연된 공격 요청은 실제로 그려진 위치에서 판정한다. 접속 거절 후 재시도할 수 있고 플레이 중 서버 감시기가 재시작하지 않는다.

PvP 쌍둥이 보스 테스트는 PvE에서 쌍을 만든 뒤 PvP 보상 중복 방지만 검사한다. PvP 스폰은 `enemies.js`의 `threatScale()`에서 `SCALE_KNEE` 미정의 오류가 발생한다.

## 기준의 대상 중 테스트가 비어 있는 항목

1. **A** · 일시정지 중 서버 적 패턴 타이머(`nextShot`, `nextHop`, `TIME_FIELDS`) 보존.
2. **A** · 일시정지 중 보스 링과 길들인 변칙의 타이머 보존.
3. **C** · 솔로 Worker 전송(`frontend/src/soloTransport.js`)의 메시지 형식.
4. **E** · 감쇠·보호막·배율을 함께 적용했을 때도 최종 피해가 유한하고 음수가 되지 않는다는 일반 불변식.

런 진행은 서버에 저장된다. 재접속 복원과 로컬 로드아웃·튜토리얼 표시 저장은 기존 테스트가 다룬다.
