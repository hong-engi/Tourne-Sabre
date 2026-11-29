// Browser/server shared, dependency-free progression rules.
// Stays CommonJS for the backend, so avoid syntax that makes the production
// Babel build inject ES-module helpers: object/array spread and for...of.
// (shared-modules.test.js checks this.)
const TREES = [
  {id:'storm', name:'폭풍', color:'#8dd8cf'}, {id:'titan',name:'거신',color:'#e8bc77'},
  {id:'lance',name:'관통',color:'#b5b0f0'}, {id:'resolve',name:'불굴',color:'#a9ce91'},
  {id:'skill',name:'스킬',color:'#f2a7c3'},
];
const BOOK=require('./skillBook');
// Augment rarities, like an arena draft: each offer rolls one rarity and shows
// three random augments of it. Every offer starts from the same odds; each
// offer without gold (or prismatic) raises that tier's odds until it appears.
const TIERS = [
  {id:'silver',name:'실버',color:'#c9d4dc'},
  {id:'gold',name:'골드',color:'#f0c36a'},
  {id:'prismatic',name:'프리즘',color:'#d6a2ff'},
  {id:'transcendent',name:'초월',color:'#ffffff'},
];
const BASE_ODDS = {silver:39,gold:45,prismatic:15,transcendent:1};
// From level 15: prismatic starts at 20, gold at 43, transcendent at 2 (+1 per
// offer without one, up to 10).
const LATE_LEVEL = 15, LATE_ODDS = {gold:43,prismatic:20,transcendent:2};
const PITY_STEP = {gold:10,prismatic:5};
// Each of the three cards in an offer can be rerolled once.
const OFFER_SIZE = 3;
// Shared ceilings so no stack of augments breaks the game.
const CAPS = {damageReduction:.65, length:2.8};
const DEFAULT_STACK = 3;
// `stack: true` augments can be taken up to `max` times (3 when unset).
// Flat bonuses add up; damage taken multiplies. Shared caps live in CAPS.
// Everything else can be owned once. `spell` limits an augment to players who
// brought that D/F spell.
const AUGMENTS = [
  // Silver: big, simple boosts and the build-defining tricks.
  {id:'spin',tree:'storm',name:'날쌘 궤도',tier:'silver',stack:true,max:99,description:'검 회전 속도 +30% (횟수 제한 없음, 합산)'},
  {id:'haste',tree:'storm',name:'바람의 호흡',tier:'silver',stack:true,max:99,description:'Q W E R 재사용 대기시간 ×0.9 (횟수 제한 없음, 곱연산)'},
  {id:'top',tree:'storm',name:'팽이',tier:'silver',description:'1초 동안 움직이지 않으면 검 회전과 검 피해가 +80%까지 오른다 · 움직이면 5초에 걸쳐 풀린다'},
  {id:'cyclone',tree:'storm',name:'회오리 베기',tier:'silver',requires:'reverse',description:'역회전 베기로 휘두르는 한 바퀴 동안 검이 부드럽게 늘어나 최대 2.5배가 되었다가 다시 돌아온다 · 역회전 베기 대기시간 -10%'},
  {id:'length',tree:'titan',name:'장검',tier:'silver',stack:true,max:99,description:'검 길이 +30% (횟수 제한 없음, 합산 · 상시 검 길이는 최대 2.8배)'},
  {id:'duration',tree:'titan',name:'거인의 호흡',tier:'silver',requires:'giant',description:'거대 검 지속시간 +1초 · 거대 검 대기시간 -10%'},
  {id:'reach',tree:'lance',name:'긴 창끝',tier:'silver',stack:true,max:2,requires:'thrust',description:'찌르기 사거리 +75% (찌르는 시간은 그대로) · 찌르기 대기시간 ×0.9 (최대 2회, 대기시간은 곱연산)'},
  {id:'pierce',tree:'lance',name:'예리한 일격',tier:'silver',stack:true,max:2,requires:'thrust',description:'찌르기 피해 +50% · 찌르기 대기시간 ×0.9 (최대 2회, 대기시간은 곱연산)'},
  {id:'runner',tree:'lance',name:'질주 칼날',tier:'silver',description:'느릴수록 검이 길어진다 · 멈춰 있으면 +50%, 가장 빠를 때는 +30%'},
  {id:'fleet',tree:'resolve',name:'가벼운 발',tier:'silver',stack:true,max:4,description:'이동 속도 +25% (최대 4회, 합산)'},
  {id:'armor',tree:'resolve',name:'단단한 피부',tier:'silver',stack:true,max:3,description:'받는 피해 ×0.9 · 여러 장이면 곱해진다 (최대 3회)'},
  {id:'harvest',tree:'resolve',name:'수확의 칼날',tier:'silver',description:'얻는 경험치 +25% · 검에 닿은 경험치 결정도 주워 담는다'},
  {id:'longThrow',tree:'storm',name:'먼 비행',tier:'silver',stack:true,max:2,requires:'boomerang',description:'부메랑 비거리 +25% · 칼날 크기 +15% · 대기시간 -10% (최대 2회)'},
  {id:'momentum',tree:'lance',name:'가속 돌진',tier:'silver',stack:true,max:2,requires:'dash',description:'돌진 베기 거리 +20% · 피해 +50% · 대기시간 -10% (최대 2회)'},
  {id:'reverse',tree:'storm',name:'역류',tier:'silver',requires:'reverse',description:'역회전 베기 후 다음 5회 적중 피해 +100% · 역회전 베기 대기시간 -10%'},
  {id:'chain',tree:'storm',name:'연쇄',tier:'silver',requires:'accel',description:'적 적중마다 회전 가속 대기시간 0.3초 감소 · 회전 가속 대기시간 -10%'},
  {id:'bloodlust',tree:'storm',name:'피의 갈증',tier:'silver',description:'처치할 때마다 4초간 검 회전 +35% (최대 5중첩)'},
  {id:'knockback',tree:'titan',name:'중량',tier:'gold',description:'적중한 적을 크게 밀쳐낸다'},
  {id:'tip',tree:'titan',name:'칼끝 일격',tier:'silver',description:'칼날 끝 20% 부분으로 맞히면 피해 +100%'},
  {id:'vampire',tree:'titan',name:'흡혈',tier:'silver',stack:true,max:3,description:'적을 처치할 때마다 최대 체력의 2%를 회복한다 · 한 장 더 고를 때마다 회복량 +2% (최대 3장, 6%)'},
  {id:'doubleEdge',tree:'titan',name:'쌍날검',tier:'silver',description:'반대쪽에 얇은 칼날이 하나 더 돈다 (피해 60%)'},
  {id:'pursuit',tree:'lance',name:'추격',tier:'silver',requires:['thrust','dash'],description:'찌르기·돌진 베기 후 3초간 이동 속도 +100% · 찌르기·돌진 베기 대기시간 -10%'},
  {id:'execute',tree:'lance',name:'처형',tier:'silver',requires:'thrust',description:'찌르기로 적을 처치할 때마다 찌르기 대기시간 3초 감소 · 찌르기 대기시간 -10%'},
  {id:'riposte',tree:'lance',name:'반격',tier:'silver',description:'맞는 순간 피해를 절반만 받고, 1초 동안 검 적중 피해 +200% (5초마다)'},
  {id:'spoils',tree:'resolve',name:'전리품',tier:'silver',description:'적을 처치할 때마다 최대 체력 5%의 보호막을 5초간 얻는다 (최대 25%까지 쌓인다)'},
  {id:'thorns',tree:'resolve',name:'가시 갑옷',tier:'gold',description:'적과 부딪혀 받는 피해 80% 감소 · 부딪힌 적에게 공격력의 150% 반격'},
  {id:'turretTwin',tree:'titan',name:'포병대',tier:'silver',requires:'turret',description:'검 포탑을 2번까지 충전해 연달아 세울 수 있다 · 지속시간 +3초 · 검 포탑 대기시간 -10%'},
  {id:'aftershock',tree:'titan',name:'여진',tier:'silver',requires:'slam',description:'내려찍기 0.6초 뒤 같은 자리에 여진이 한 번 더 터진다 (공격력 150%) · 내려찍기 대기시간 -10%'},
  {id:'wildfire',tree:'storm',name:'들불',tier:'silver',requires:'ignite',description:'불타는 적이 죽으면 주변 220 안의 가까운 적 둘에게 불이 옮겨 붙는다'},
  {id:'frenzy',tree:'storm',name:'칼춤',tier:'silver',requires:'twinBlade',description:'쌍검을 시전하는 동안 처치 시 지속시간이 0.5초 증가합니다 · 쌍검 대기시간 -10%'},
  {id:'firstBeat',tree:'lance',name:'첫 박자',tier:'silver',description:'3초 동안 검을 맞히지 않으면 검이 크게 커진다 · 그 상태로 맞히면 2초 동안 검 피해 +200%'},
  {id:'scent',tree:'resolve',name:'경험의 향기',tier:'silver',description:'경험치 결정이 두 배 거리에서 자석처럼 끌려온다 · 얻는 경험치 +25%'},
  {id:'critEdge',tree:'lance',name:'치명 검식',tier:'silver',description:'검 적중이 20% 확률로 치명타가 되어 피해가 2배가 된다 (번개·폭발 같은 추가 피해는 제외)'},
  {id:'keenEye',tree:'lance',name:'날카로운 눈',tier:'silver',stack:true,max:3,description:'치명타 확률이 10% 오른다 (최대 3장, 합산)'},
  {id:'heavyCrit',tree:'titan',name:'급소 가격',tier:'silver',stack:true,max:2,description:'치명타 피해가 기본 2배에서 한 장마다 +0.5배 늘어난다 (최대 2장, 3배)'},
  {id:'critTip',tree:'lance',name:'칼끝 급소',tier:'silver',description:'칼날 끝 20% 부분으로 맞히면 치명타 확률이 30% 더 오른다'},
  {id:'critThrust',tree:'lance',name:'정밀 찌르기',tier:'silver',requires:'thrust',description:'찌르기 적중은 언제나 치명타가 된다 · 찌르기 대기시간 -10%'},
  {id:'breather',tree:'resolve',name:'숨 고르기',tier:'silver',description:'5초간 피해를 받지 않을 때의 체력 재생이 3배가 된다 (초당 최대 체력 1.5% → 4.5%)'},

  // Gold: what used to be the rarest tier.
  {id:'tempest',tree:'storm',name:'태풍',tier:'prismatic',requires:'accel',description:'회전 가속 동안 주변 적을 검 범위까지 끌어당겨 돌진을 끊고 무적이 된다 · 대신 회전 가속 지속시간 -1초 · 회전 가속 대기시간 -30%'},
  {id:'quake',tree:'titan',name:'지각 붕괴',tier:'gold',requires:'giant',description:'거대 검 동안 검 끝으로 맞히면 그 자리에 충격파가 터져, 반경 110 안의 다른 적에게 그 타격 피해의 60%를 준다 · 거대 검 대기시간 -20%'},
  {id:'colossus',tree:'titan',name:'거상',tier:'gold',description:'최대 체력 +50% · 검 길이 ×1.6 (다른 길이 증가와 곱해진다)'},
  {id:'glassCannon',tree:'titan',name:'유리 대포',tier:'gold',description:'최대 체력의 25%가 영구히 빈칸으로 남는다 (75%까지만 찬다, 앞으로 늘어나는 체력도 마찬가지) · 모든 검 피해 ×1.5'},
  {id:'twin',tree:'lance',name:'쌍아',tier:'gold',requires:'thrust',description:'찌르기를 최대 3회 충전 · 찌르기 대기시간 -20%'},
  {id:'berserk',tree:'lance',name:'광전사',tier:'gold',description:'체력 60% 이하일 때 검 피해 ×1.5, 30% 이하일 때 ×2.5, 10% 이하일 때 ×4'},
  {id:'mirror',tree:'lance',name:'분신',tier:'gold',requires:['blink','thrust','dash'],description:'점멸·찌르기·돌진 베기 뒤 그 자리에 2초간 검을 휘두르는 분신이 남는다 (피해 80%) · 찌르기·돌진 베기 대기시간 -20%'},
  {id:'immortal',tree:'resolve',name:'불사',tier:'gold',description:'단 1회 치명상을 버틴다 · 체력 1로 5초 동안 무적이 된 뒤 최대 체력 30%를 회복한다'},
  {id:'orb',tree:'storm',name:'수호 구슬',tier:'gold',description:'구슬 6개가 몸 주위를 돈다. 적에 닿으면 공격력 70% 피해를 주고, 날아오는 투사체에 닿으면 막아 준다. 닿은 구슬은 사라지고 1.5초마다 하나씩 다시 생긴다. 남은 구슬은 다시 고르게 퍼져 돈다'},
  {id:'corpseBomb',tree:'titan',name:'시체 폭발',tier:'gold',description:'처치한 적이 터지며 반경 120 안의 적에게 공격력 200% 피해 (폭발로 죽은 적은 다시 터지지 않음)'},
  {id:'guillotine',tree:'lance',name:'단두대',tier:'gold',description:'체력이 20% 이하인 적은 검에 닿는 즉시 처치 · 검에 맞아 20% 아래로 떨어진 적도 바로 처치 (보스 제외)'},
  {id:'blinkStrike',tree:'lance',name:'착지 충격',tier:'gold',requires:'blink',description:'점멸 도착 지점 반경 140에 충격파 (공격력 250%)가 터지며 적을 밀쳐낸다 · 점멸 대기시간 -20%'},
  {id:'debt',tree:'titan',name:'빚진 힘',tier:'gold',description:'모든 피해 ×1.5 · 모든 회복량 -50%'},
  {id:'critHeal',tree:'resolve',name:'피의 치명',tier:'gold',description:'치명타를 낼 때마다 최대 체력 1%를 회복한다 (초당 최대 5%)'},
  {id:'critChain',tree:'storm',name:'치명 연쇄',tier:'gold',description:'치명타가 나면 그 피해의 50%가 가까운 다른 적 하나(거리 200 안)에게 튄다'},
  {id:'critExecute',tree:'lance',name:'확인 사살',tier:'gold',description:'체력이 50% 이하인 적에게는 치명타 확률이 25% 더 오른다'},
  {id:'critShock',tree:'titan',name:'치명 충격',tier:'gold',description:'치명타 맞은 적은 크게 밀려나고 0.5초 기절한다'},
  {id:'critStreak',tree:'storm',name:'몰아치기',tier:'gold',description:'치명타가 나면 1.5초 동안 치명타 확률이 30% 더 오른다'},
  {id:'extraBlade',tree:'storm',name:'추가 검',tier:'gold',description:'같은 크기의 검 1자루가 더 생겨 함께 돈다. 검의 폭풍과 함께 고르면 검이 모두 합쳐진다'},
  {id:'chrono',tree:'resolve',name:'시간 왜곡',tier:'gold',description:'체력 35% 이하일 때 주변 380 안의 적과 투사체가 60% 느려진다 (범위가 바닥에 표시된다)'},

  // Prismatic: run-changing.
  {id:'parry',tree:'resolve',name:'반사',tier:'prismatic',description:'검으로 적 투사체를 되받아쳐 날려 보낸다 · 되돌아간 투사체는 내 공격력의 150% 피해를 준다'},
  {id:'orbPrism',tree:'storm',name:'구슬 성좌',tier:'prismatic',needsAugment:'orb',description:'수호 구슬이 12개로 늘어나고 0.75초마다 하나씩 다시 생긴다 · 수호 구슬을 가지고 있을 때만 나온다'},
  {id:'critBurst',tree:'titan',name:'치명 폭발',tier:'prismatic',description:'치명타가 난 자리에서 폭발이 일어나 반경 120 안의 다른 적에게 공격력 100% 피해를 준다 (0.2초 간격)'},
  {id:'critLord',tree:'lance',name:'필살',tier:'prismatic',description:'치명타 확률 +15% · 치명타 피해가 1.5배 더 커진다 (기본 2배 → 3배)'},
  {id:'lightning',tree:'storm',name:'연쇄 번개',tier:'prismatic',description:'검 적중 시 30% 확률로 가까운 적 3명에게 번개 (공격력 60%)'},
  {id:'bladeStorm',tree:'storm',name:'검의 폭풍',tier:'prismatic',description:'같은 크기의 검 2자루가 더 생긴다'},
  {id:'stormLord',tree:'storm',name:'뇌신',tier:'prismatic',description:'1.5초마다 가까운 적 3명에게 벼락 (공격력 150%)'},
  {id:'perpetual',tree:'storm',name:'영구 기관',tier:'prismatic',description:'Q W E R 재사용 대기시간 -30% (다른 대기시간 감소와 곱연산)'},
  {id:'titanForm',tree:'titan',name:'거인화',tier:'prismatic',description:'검 길이 ×2 · 굵기 ×1.5 · 모든 검 피해 ×2 · 이동 속도 ×0.85'},
  {id:'chainReaction',tree:'titan',name:'연쇄 폭발',tier:'prismatic',description:'적을 처치하면 그 자리가 폭발해 주변 적에게 공격력의 200% 피해를 준다. 그 폭발로 쓰러진 적은 한 번 더 폭발해 주변에 공격력의 100% 피해를 준다.'},
  {id:'stormMath',tree:'storm',name:'폭풍의 계산',tier:'prismatic',description:'검으로 10번 맞힐 때마다 가까운 적 4명에게 벼락이 떨어져 공격력의 140% 피해를 준다'},
  {id:'brink',tree:'resolve',name:'삶과 죽음의 경계',tier:'prismatic',description:'체력이 30% 이하일 때 검 피해가 2배가 되고, 받는 피해가 40% 줄어들며, 검으로 준 피해의 20%만큼 체력을 회복한다'},
  {id:'guardians',tree:'lance',name:'수호 검진',tier:'prismatic',description:'검 2자루가 넓은 원을 그리며 주위를 지킨다 (피해 100%)'},
  {id:'vampLord',tree:'resolve',name:'흡혈 군주',tier:'prismatic',description:'검으로 준 피해의 5%만큼 체력을 회복한다 · 회복으로 최대 체력을 넘친 양의 절반을 3초 보호막으로 바꾼다(최대 최대 체력의 12%)'},
  {id:'gravity',tree:'resolve',name:'중력장',tier:'prismatic',description:'주변 320 안에 중력장이 펼쳐져 적을 40% 느리게 만들고, 1초마다 공격력의 80% 피해를 준다 · 일반 적은 내 몸에 부딪히지 않도록 검이 닿는 거리에 붙잡아 둔다'},
].concat(BOOK.NEW_AUGMENTS);
// Q W E R skills. Any four different ones can sit on the four keys.
const SKILLS = [
  {id:'reverse',name:'역회전 베기',cooldown:600,duration:300,description:'검이 0.3초 만에 반대 방향으로 한 바퀴를 휘두른다 (검 회전 속도가 빨라질수록 이 시간도 비례해서 짧아진다)'},
  {id:'giant',name:'거대 검',cooldown:5000,duration:3000,description:'3초간 검이 65% 길어지고 적을 밀쳐낸다 · 피해 ×1.5 (다른 길이 증가와 곱해진다)'},
  {id:'accel',name:'회전 가속',cooldown:5000,duration:3000,description:'3초간 검 회전 속도 ×2.5 (다른 회전 증가와 곱해진다)'},
  {id:'thrust',name:'찌르기',cooldown:3000,duration:350,description:'검을 길게 찌르고 거두며 같은 적을 왕복 한 번씩 공격한다 · 각각 피해 ×2.4, 적중 시 2초 기절'},
  {id:'dash',name:'돌진 베기',cooldown:5500,duration:260,distance:320,invulnerable:660,description:'이동 방향으로 320만큼 돌진하며 크게 벤다 · 피해 ×1.8, 적을 날려 보낸다. 돌진 중과 종료 후 0.4초 동안 무적'},
  {id:'twinBlade',name:'쌍검',cooldown:5000,duration:3000,description:'3초간 같은 크기의 검이 하나 더 돈다'},
  {id:'turret',name:'검 포탑',cooldown:6000,duration:6000,description:'6초간 스킬과 증강 효과를 함께 쓰는 분신 포탑(피해 80%)을 세운다'},
  {id:'boomerang',name:'부메랑',cooldown:2500,duration:900,distance:320,description:'검 하나를 이동 방향으로 던진다 · 피해 150%. 돌아올 때까지 몸 주위의 검이 하나 줄어든다'},
  {id:'slam',name:'내려찍기',cooldown:9000,duration:0,radius:260,description:'주변 땅을 내리쳐 공격력 250% 피해를 준다 · 돌진 중인 적도 크게 밀쳐내고 3초 동안 50% 느리게 만든다'},
].concat(BOOK.NEW_SKILLS);
const DEFAULT_SKILLS = ['reverse','giant','accel','thrust'];
// D/F summoner-style spells. Players bring two.
const SPELLS = [
  {id:'blink',name:'점멸',cooldown:12000,duration:180,distance:210,description:'이동 방향으로 210만큼 순식간에 돌진한다 · 지나가는 길의 적을 크게 밀쳐내고 날아오는 투사체를 되돌려 보낸다. 돌진하는 동안 무적'},
  {id:'ghost',name:'유체화',cooldown:20000,duration:6000,description:'6초간 이동 속도 ×1.45 · 적을 통과하고 몸 충돌 피해를 받지 않는다'},
  {id:'heal',name:'회복',cooldown:25000,duration:5000,amount:.3,description:'5초 동안 최대 체력의 30%를 서서히 회복한다 (매초 6%)'},
  {id:'ignite',name:'점화',cooldown:20000,duration:7000,description:'7초간 검에 불이 붙는다 · 벤 적은 3초간 불타며 매초 공격력 40% 피해'},
  {id:'barrier',name:'방벽',cooldown:30000,duration:10000,amount:.5,description:'10초간 최대 체력 50%만큼 피해를 막는 보호막'},
  {id:'exhaust',name:'탈진',cooldown:20000,duration:3000,radius:300,description:'주변 적을 3초간 60% 느리게 하고, 그 적이 주는 피해를 40% 줄인다'},
  {id:'smite',name:'벼락',cooldown:15000,duration:0,radius:400,description:'가장 가까운 적에게 큰 벼락 (50 + 레벨×10 고정 피해) · 그 주변 적 3 + 레벨÷5명에게도 40% 피해가 튄다'},
].concat(BOOK.NEW_SPELLS);
// Spell pairs that cannot be brought together.
const SPELL_CONFLICTS = [];
const DEFAULT_SPELLS = ['blink','heal'];
function pickDistinct(list,pool,count,fallback) {
  const ids=Array.isArray(list)?list.filter(id=>pool.some(s=>s.id===id)):[];
  return ids.length===count && new Set(ids).size===count ? ids : fallback.slice();
}
const validSpells=list=>{
  const ids=pickDistinct(list,SPELLS,2,DEFAULT_SPELLS);
  return SPELL_CONFLICTS.some(pair=>pair.every(id=>ids.includes(id)))?DEFAULT_SPELLS.slice():ids;
};
const validSkills=list=>pickDistinct(list,SKILLS,4,DEFAULT_SKILLS);
// Everything the player brought (QWER skills and D/F spells), for augment
// requirements. Accepts {skills,spells} or a bare spell list.
function kitOf(loadout) {
  if (Array.isArray(loadout)) return DEFAULT_SKILLS.concat(loadout);
  return validSkills(loadout&&loadout.skills).concat(validSpells(loadout&&loadout.spells));
}
function rank(owned,id) {return (owned || []).filter(x=>x===id).length;}
function stackMax(a) {return a.stack ? (a.max || DEFAULT_STACK) : 1;}
// Reaching level L+1 from L costs 40 + 20*(L-1) XP: 40, 60, 80, ...
// so the total to reach level L is 10(L-1)^2 + 30(L-1).
function xpForLevel(level) {const n=Math.max(0,level-1);return 10*n*n+30*n;}
function levelForXp(xp) {
  xp=Math.max(0,Number(xp)||0);
  let level=1+Math.floor((-30+Math.sqrt(900+40*xp))/20+1e-9);
  while (xpForLevel(level+1)<=xp) level++;
  while (level>1 && xpForLevel(level)>xp) level--;
  return level;
}
// Arena XP pickups: fewer on the map, and mostly small chips so early levels
// come at a slower pace. Weights: chip 1-3 (60%), gem 4-7 (28%),
// cluster 8-11 (10%), crown 12-16 (2%). Average about 3.9 XP per pickup.
const PICKUP_COUNT=400;
const PICKUP_XP_TABLE=[[0.60,1,3],[0.88,4,7],[0.98,8,11],[1,12,16]];
function rollPickupXp(rand=Math.random) {
  const r=rand();
  const row=PICKUP_XP_TABLE.find(t=>r<t[0])||PICKUP_XP_TABLE[PICKUP_XP_TABLE.length-1];
  return row[1]+Math.floor(rand()*(row[2]-row[1]+1));
}
function offerCount(level) {return Math.floor(level/3);}
function available(a,owned,loadout) {
  const kit=kitOf(loadout);
  if (a.requiresAll && !a.requiresAll.every(id=>kit.includes(id))) return false;
  if (a.needsAugment && !(owned||[]).includes(a.needsAugment)) return false;
  if (a.needsMove && !kit.some(id=>MOVERS.includes(id))) return false;
  return rank(owned,a.id)<stackMax(a) && (!a.requires || [].concat(a.requires).some(id=>kit.includes(id)));
}
const MOVERS=['dash','blink','markShot'];
function canChoose(owned,level,id,offer) {
  owned=owned || [];
  const a=AUGMENTS.find(a=>a.id===id);
  if (!a || owned.length>=offerCount(level) || rank(owned,id)>=stackMax(a)) return false;
  return !!offer && (offer.options || []).includes(id);
}
// `late` is {level, owned}: early transcendent odds are half the late base rate.
function tierOdds(pity,late) {
  const lv=(late&&late.level)||0,isLate=lv>=LATE_LEVEL;
  const base=isLate?LATE_ODDS:BASE_ODDS;
  const transcendent=isLate?Math.min(10,LATE_ODDS.transcendent+((pity&&pity.transcendent)||0)):BASE_ODDS.transcendent;
  const prismatic=Math.min(100-transcendent,Math.min(45,base.prismatic+PITY_STEP.prismatic*((pity&&pity.prismatic)||0)));
  const gold=Math.min(100-prismatic-transcendent,base.gold+PITY_STEP.gold*((pity&&pity.gold)||0));
  return {silver:100-prismatic-gold-transcendent,gold,prismatic,transcendent};
}
// A gold resets the gold counter, a prismatic (or transcendent) resets both.
function nextPity(pity,tier,late) {
  const gold=(pity&&pity.gold)||0,prismatic=(pity&&pity.prismatic)||0,t=(pity&&pity.transcendent)||0;
  const nextT=tier==='transcendent'?0:(late&&late.level>=LATE_LEVEL?t+1:t);
  if (tier==='prismatic'||tier==='transcendent') return {gold:0,prismatic:0,transcendent:nextT};
  if (tier==='gold') return {gold:0,prismatic:prismatic+1,transcendent:nextT};
  return {gold:gold+1,prismatic:prismatic+1,transcendent:nextT};
}
function rollTier(pity,random,late) {
  const odds=tierOdds(pity,late);
  let roll=random()*100;
  const hit=TIERS.find(t=>(roll-=odds[t.id])<0);
  return (hit||TIERS[0]).id;
}
// Pick OFFER_SIZE augments of one tier the player can still take. `avoid`
// (the previous options on a reroll) is skipped while enough others remain.
function offerOptions(owned,tier,random,avoid=[],loadout) {
  const open=AUGMENTS.filter(a=>a.tier===tier && available(a,owned,loadout));
  const fresh=open.filter(a=>!avoid.includes(a.id));
  const pool=(fresh.length>=OFFER_SIZE?fresh:open).map(a=>a.id);
  for (let i=pool.length-1;i>0;i--) {const j=Math.floor(random()*(i+1));const swap=pool[i];pool[i]=pool[j];pool[j]=swap;}
  const pick=pool.slice(0,OFFER_SIZE);
  // At least one card for an equipped skill whenever this tier has one.
  const isExclusive=id=>{const a=AUGMENTS.find(x=>x.id===id);return !!(a&&(a.exclusive||a.requires));};
  if (tier!=='transcendent' && !pick.some(isExclusive)) {
    const extra=pool.slice(OFFER_SIZE).find(isExclusive);
    if (extra) pick[pick.length-1]=extra;
  }
  return pick;
}
function rollOffer(owned,random=Math.random,loadout,pity,level=0) {
  owned=owned || [];
  const tier=rollTier(pity,random,{level,owned});
  // Fall back to another tier if this one has nothing left to offer.
  const order=[tier].concat(TIERS.map(t=>t.id).filter(id=>id!==tier));
  for (let k=0;k<order.length;k++) {
    const id=order[k];
    const options=offerOptions(owned,id,random,[],loadout);
    if (options.length) return {tier:id,options,rerolled:options.map(()=>false),seen:[]};
  }
  return null;
}
// Replace one card of the offer with another augment of the same tier that
// is not on the table and was not rerolled away. Each card rerolls once;
// returns null when that card was already rerolled or nothing else is left.
function rerollOffer(owned,offer,index,random=Math.random,loadout) {
  const options=(offer&&offer.options)||[],rerolled=(offer&&offer.rerolled)||options.map(()=>false);
  if (!Number.isInteger(index) || index<0 || index>=options.length || rerolled[index]) return null;
  const seen=(offer.seen||[]).concat([options[index]]);
  const pool=AUGMENTS.filter(a=>a.tier===offer.tier && available(a,owned||[],loadout) && !options.includes(a.id) && !seen.includes(a.id));
  if (!pool.length) return null;
  const pick=pool[Math.floor(random()*pool.length)].id;
  return Object.assign({},offer,{options:options.map((id,i)=>i===index?pick:id),rerolled:rerolled.map((done,i)=>done||i===index),seen});
}
const AUGMENT_STACK_MAX=new Map(AUGMENTS.map(a=>[a.id,stackMax(a)]));
const MODIFIERS_CACHE=new Map();
function modifiers(owned) {
  const list=Array.isArray(owned)?owned:null;
  const cacheKey=list&&list.length?list.join('|'):'';
  const cached=MODIFIERS_CACHE.get(cacheKey);
  if (cached) return cached;
  const counts=Object.create(null);
  const own={};
  if (list) {
    for (let i=0;i<list.length;i++) {
      const id=list[i];
      own[id]=true;
      counts[id]=(counts[id]||0)+1;
    }
  }
  const n=id=>{
    const c=counts[id];
    if (!c) return 0;
    const cap=AUGMENT_STACK_MAX.get(id);
    return cap?Math.min(c,cap):0;
  },has=id=>n(id)>0;
  const result={own, spin:1+.3*n('spin'),
    hasteCooldown:.9**n('haste')*(has('perpetual')?.7:1)*(has('timeSplitter')?.85:1),
    length:Math.min(CAPS.length,(1+.3*n('length'))*(has('colossus')?1.6:1)*(has('titanForm')?2:1)), width:has('titanForm')?1.5:1,
    giantDuration:3000+1000*n('duration'), giantCooldownCut:0,
    reverseCooldown:.9**((has('xQ01')?1:0)+(has('cyclone')?1:0)+(has('reverse')?1:0)),
    thrustCooldown:.9**(n('reach')+n('pierce')+n('xQ02')+(has('pursuit')?1:0)+(has('execute')?1:0)+(has('critThrust')?1:0))*(has('twin')?.8:1)*(has('mirror')?.8:1),
    giantCooldown:.9**((has('xW01')?1:0)+(has('duration')?1:0))*(has('quake')?.8:1),
    accelCooldown:.9**(has('chain')?1:0)*(has('tempest')?.7:1),
    twinBladeCooldown:.9**((has('xR01')?1:0)+(has('frenzy')?1:0)),
    turretCooldown:.9**((has('xR02')?1:0)+(has('turretTwin')?1:0)),
    slamCooldown:.9**((has('xR03')?1:0)+(has('aftershock')?1:0)),
    dashInvulnerable:660+(has('hookStep')||has('chainRush')?400:0), fortressLength:has('fortress')?1.3:1, reach:1+.75*n('reach'), pierce:1+.5*n('pierce'),
    hpScale:has('colossus')?1.5:1, hpCapRatio:has('glassCannon')?.75:1,
    movement:(1+.25*n('fleet'))*(has('titanForm')?.85:1),
    damageTaken:Math.max(1-CAPS.damageReduction,.9**n('armor')), thornsPower:has('thorns')?1.5:0,
    lightningChance:has('lightning')?.3:0, corpseBomb:has('corpseBomb')?2:0, orbs:has('orb')?(has('orbPrism')?12:6):0, orbRegen:has('orbPrism')?750:1500,
    critChance:.2*n('critEdge')+.1*n('keenEye')+(has('critLord')?.15:0), critDamage:(2+.5*n('heavyCrit'))*(has('critLord')?1.5:1),
    blinkCooldown:(has('blinkStrike')?.8:1)*(has('xD01')?.7:1), ghostCooldown:has('xD02')?.9:1,
    vampireHeal:.02*n('vampire'), longThrow:1+.25*n('longThrow'), throwSize:1+.15*n('longThrow'), boomerangCooldown:.9**n('longThrow'),
    momentum:1+.2*n('momentum'), momentumDamage:1+.5*n('momentum'), dashCooldown:.9**(n('momentum')+(has('xE02')?1:0)+(has('pursuit')?1:0))*(has('mirror')?.8:1), xpScale:(has('harvest')?1.25:1)*(has('scent')?1.25:1), contactTaken:has('thorns')?.2:1,
    damageScale:(has('glassCannon')?1.5:1)*(has('titanForm')?2:1)*(has('debt')?1.5:1),
    healScale:has('debt')?.5:1, magnet:has('scent'),
    thrustCharges:has('twin')?3:1, extraBlades:(has('extraBlade')?1:0)+(has('bladeStorm')?2:0)+(has('rainbowKing')?2:0),
    reverse:has('reverse'),chain:has('chain'),tempest:has('tempest'),knockback:has('knockback'),
    tip:has('tip'),quake:has('quake'),pursuit:has('pursuit'),execute:has('execute'),
    twin:has('twin'),spoils:has('spoils'),immortal:has('immortal'),
    thorns:has('thorns'),vampire:has('vampire'),berserk:has('berserk'),
    harvest:has('harvest'),top:has('top'),cyclone:has('cyclone'),runner:has('runner'),
    lightning:has('lightning'),orb:has('orb'),bloodlust:has('bloodlust'),doubleEdge:has('doubleEdge'),
    guillotine:has('guillotine'),riposte:has('riposte'),blinkStrike:has('blinkStrike'),parry:has('parry'),
    turretTwin:has('turretTwin'),aftershock:has('aftershock'),wildfire:has('wildfire'),frenzy:has('frenzy'),
    glassCannon:has('glassCannon'),mirror:has('mirror'),chrono:has('chrono'),
    bladeStorm:has('bladeStorm'),stormLord:has('stormLord'),perpetual:has('perpetual'),titanForm:has('titanForm'),
    chainReaction:has('chainReaction'),firstBeat:has('firstBeat'),breather:has('breather'),critEdge:has('critEdge'),stormMath:has('stormMath'),brink:has('brink'),guardians:has('guardians'),vampLord:has('vampLord'),gravity:has('gravity')};
  if (MODIFIERS_CACHE.size>=256) MODIFIERS_CACHE.delete(MODIFIERS_CACHE.keys().next().value);
  MODIFIERS_CACHE.set(cacheKey,result);
  return result;
}
// 유리 대포 leaves part of the health bar permanently empty: hp never refills past this.
function hpCap(hpmax,owned) {return Math.round((hpmax||100)*modifiers(owned).hpCapRatio);}
function stats(level,owned) {
  const mod=modifiers(owned);
  const growth=1.1**(Math.max(1,level||1)-1);
  return {hpmax:Math.round(100*growth*mod.hpScale), damage:10*growth};
}
function resolveDamage(p,amount,now) {
  let shield=p.shieldUntil>now ? p.shield || 0 : 0;
  if (p.hp<=0 || p.invulnerableUntil>now || p.choosingAugment) return {hp:p.hp,shield,reviveUsed:!!p.reviveUsed,invulnerableUntil:p.invulnerableUntil || 0};
  amount=Math.round(amount*modifiers(p.augments).damageTaken);
  const absorbed=Math.min(shield,amount); shield-=absorbed;
  let hp=p.hp-(amount-absorbed), reviveUsed=!!p.reviveUsed, invulnerableUntil=p.invulnerableUntil || 0;
  let reviveHealAt;
  if (hp<=0 && modifiers(p.augments).immortal && !reviveUsed) {hp=1;reviveUsed=true;invulnerableUntil=now+5000;reviveHealAt=now+5000;}
  // 불사: after the 5s invulnerability the arena heals 30% (see applyAttackOutcome).
  return reviveHealAt?{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil,reviveHealAt}:{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil};
}
const CHARGE={speed:520,duration:550,distance:286};
function chargeDestination(x,y,dx,dy){
  const wallX=dx>0?(2950-x)/dx:dx<0?(-2950-x)/dx:Infinity;
  const wallY=dy>0?(2950-y)/dy:dy<0?(-2950-y)/dy:Infinity;
  const length=Math.max(0,Math.min(CHARGE.distance,wallX,wallY));
  return {x:x+dx*length,y:y+dy*length};
}
function chargeTelegraph(enemy){
  if(enemy.type!=='charger'||!['windup','charge'].includes(enemy.phase)||!Number.isFinite(enemy.chargeEndX)||!Number.isFinite(enemy.chargeEndY))return null;
  const dx=enemy.chargeEndX-enemy.x,dy=enemy.chargeEndY-enemy.y;
  return {length:Math.hypot(dx,dy),angle:Math.atan2(dy,dx),endX:enemy.chargeEndX,endY:enemy.chargeEndY};
}
const PVP_STEALTH_MS = 5000;
const PVP_EXIT_COOLDOWN_MS = 300000;
const BOSS_BUFF_MS = 30000;
const BOSS_SHIELD_MS = 10000;
const BOSS_PVE_FREE_MS = 30000;
function levelToThreat(lv){
  return Math.max(1,Math.ceil((Number(lv)||1)/2));
}
module.exports={hpCap,specFor:BOOK.specFor,CODES:BOOK.CODES,LATE_LEVEL,MOVERS,CAPS,stackMax,CHARGE,chargeDestination,chargeTelegraph,PVP_STEALTH_MS,PVP_EXIT_COOLDOWN_MS,BOSS_BUFF_MS,BOSS_SHIELD_MS,BOSS_PVE_FREE_MS,levelToThreat,TREES,TIERS,BASE_ODDS,tierOdds,nextPity,AUGMENTS,SKILLS,DEFAULT_SKILLS,validSkills,SPELLS,DEFAULT_SPELLS,validSpells,kitOf,rollOffer,rerollOffer,rank,levelForXp,xpForLevel,PICKUP_COUNT,rollPickupXp,offerCount,canChoose,modifiers,stats,resolveDamage};
