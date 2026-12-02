# Effect Design Guidelines

Rules for designing and implementing combat, status, and hazard visual effects in Tourne-Sabre.

## 1. No Generic Border Auras / Outline Rings

- **Do not** add circular border auras or outline rings around players or enemies for status effects (poison, burn, bleed, slow, etc.), minor buffs, or generic hit feedback.
- Repeated rings around characters clutter the arena, obscure hitboxes, and make real defensive/spatial cues harder to read.
- **When rings are allowed**: only when the ring communicates an actual **spatial boundary, protection barrier, or timing/area mechanic** — such as an active shield bubble, parry/invulnerability window, or a ground hazard / skill zone boundary.

## 2. Express Statuses Through the Body & Particles

- **Lasting player states** (피의 연료, 점화, 중독, 은신, 유체화, 보스 버프) use one look: a **neon rim + bloom that follows the sprite silhouette** in the state's color (`NEON_TONES` / `neonBody` in `mapdraw.js`), and blade buffs use a colored neon glow on the current blade only. Do not use small pixel-art flames or bubbles for these; show one body glow at a time.
- Prefer **sprite tinting** (`ctx.filter`) and **localized particles** (rising poison bubbles, embers, droplets, sparks) directly over or around the affected character instead of drawing a ring around them.
- Keep particle counts small and lifetimes short so enemy telegraphs, projectiles, and blade arcs stay clearly readable in crowded waves.

## 3. Readability & Reduced Motion

- Render procedural effects, particles, and text at display resolution (never downsampled with pixel-art sprites).
- Respect the `reduced` motion flag: keep the status tint or static indicator clear while disabling rapid pulsing or drifting particle loops.

## 4. Telegraphs, Active Attacks, Colors & Blasts

- **예고 이펙트 (Telegraphs / Warnings)**: 모든 적의 공격 예고(선딜 화살표, 장판 예고, 퓨즈 범위 등)는 **점선**으로 그린다.
- **공격 이펙트 (Active Attacks)**: 실제 판정이 발생하는 활성 공격·장판은 **실선**으로 그린다.
- **적 공격 색상**: 기본 공격 및 예고는 가급적 **붉은색 계열**을 사용한다. 특수 속성이나 고유 기믹(독, 냉기, 화염, 바람, 함정, 공명 등)이 있는 공격은 구분을 위해 다른 색을 사용할 수 있다.
- **유저 이펙트 색상**: 플레이어의 스킬·검기·방어·충격파 등은 비교적 **하얀 계열의 푸른색**(밝은 아이스 블루 / 시안 화이트)을 사용한다.
- **폭발 이펙트 (Blasts / Explosions)**: 폭발 계열 공격이나 기믹은 가급적 **폭탄병(`bomber`)의 폭발 이펙트**(`blasts` 충격파/섬광)와 비슷한 연출로 통일한다.

## 5. Player-Attached Effects Follow the Drawn Knight

- 플레이어에 붙어 다니는 이펙트(오라, 링, 보호막, 시전자 추적 장판 등)는 **서버 스냅샷 좌표가 아니라 화면에 그려지는 기사 위치**에 그린다. 내 기사는 클라이언트 예측 위치(`me.pos`), 다른 플레이어는 보간된 위치(`renderPlayers`)를 쓴다. 서버 좌표에 그리면 스냅샷 사이에 멈췄다가 한 박자 늦게 따라와 기사와 어긋난다.
- 판정(피해, 둔화, 보호막 수치)은 계속 서버가 정한다. 클라이언트는 **그리는 위치만** 바꾼다.
- 시전자를 따라다니는 장판은 서버 `skillZones` 행에 `follow` 표시를 보내고, `mapdraw.js`의 `drawSkillZones`가 `followAnchor`로 위치를 덮어쓴다. 새 추적 장판(`follow:true`)을 만들면 이 경로를 그대로 타므로 따로 처리할 필요가 없다. 다른 경로로 그리는 부착 이펙트를 추가할 때도 같은 원칙을 따른다.
