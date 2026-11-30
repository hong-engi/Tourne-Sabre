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
