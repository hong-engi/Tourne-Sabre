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
const CAPS = {damageReduction:.65};
const DEFAULT_STACK = 3;
// `stack: true` augments can be taken up to `max` times (3 when unset).
// Flat bonuses add up; damage taken multiplies. Shared caps live in CAPS.
// Everything else can be owned once. `spell` limits an augment to players who
// brought that D/F spell.
const AUGMENTS = [
  // Silver: big, simple boosts and the build-defining tricks.
  {id:'spin',tree:'storm',name:'날쌘 궤도',tier:'silver',stack:true,max:99,description:'검 회전 속도가 +30% 증가합니다.'},
  {id:'haste',tree:'storm',name:'바람의 호흡',tier:'silver',stack:true,max:99,description:'Q·W·E·R 스킬의 재사용 대기시간이 10% 감소합니다.'},
  {id:'top',tree:'storm',name:'팽이',tier:'silver',description:'제자리에 머무르면 검 회전 속도와 공격 피해에 1초에 걸쳐 최대 ×2배가 적용됩니다. 움직이면 강화 효과가 5초에 걸쳐 사라집니다.'},
  {id:'cyclone',tree:'storm',name:'회오리 베기',tier:'silver',requires:'reverse',description:'역회전 베기를 쓰면 한 바퀴를 도는 동안 검 길이가 최대 ×2.5배가 되고 피해는 ×1.5배가 됩니다. 역회전 베기의 재사용 대기시간이 10% 감소합니다.'},
  {id:'length',tree:'titan',name:'장검',tier:'silver',stack:true,max:99,description:'검 길이가 +30% 증가합니다.'},
  {id:'duration',tree:'titan',name:'거인의 호흡',tier:'silver',requires:'giant',description:'거대 검의 지속시간이 1초 늘어나고 재사용 대기시간이 10% 감소합니다.'},
  {id:'reach',tree:'lance',name:'긴 창끝',tier:'silver',stack:true,max:2,requires:'thrust',description:'찌르기 사거리가 +75% 늘어나고 재사용 대기시간이 10% 감소합니다. 찌르기 최대 충전량이 1회 늘어납니다.'},
  {id:'pierce',tree:'lance',name:'예리한 일격',tier:'silver',stack:true,max:2,requires:'thrust',description:'찌르기 피해가 +50% 증가하고 재사용 대기시간이 10% 감소합니다. 찌르기 최대 충전량이 1회 늘어납니다.'},
  {id:'runner',tree:'lance',name:'질주 칼날',tier:'silver',description:'느리게 움직일수록 검이 길어집니다. 멈춰 있으면 검 길이가 +100%, 최고 속도로 움직이면 +15% 증가합니다.'},
  {id:'fleet',tree:'resolve',name:'가벼운 발',tier:'silver',stack:true,max:4,description:'이동 속도가 +25% 증가합니다.'},
  {id:'armor',tree:'resolve',name:'단단한 피부',tier:'silver',stack:true,max:3,description:'받는 피해에 ×0.9배가 적용됩니다.'},
  {id:'harvest',tree:'resolve',name:'수확의 칼날',tier:'silver',description:'경험치 획득량이 +25% 증가합니다. 검이 닿은 경험치 결정도 주울 수 있습니다.'},
  {id:'longThrow',tree:'storm',name:'먼 비행',tier:'silver',stack:true,max:2,requires:'boomerang',description:'부메랑의 비거리가 +25%, 칼날 크기가 +15% 증가합니다. 재사용 대기시간이 10% 감소합니다.'},
  {id:'momentum',tree:'lance',name:'가속 돌진',tier:'silver',stack:true,max:2,requires:'dash',description:'돌진 베기의 이동 거리가 +20%, 피해가 +50% 증가합니다. 재사용 대기시간이 10% 감소합니다.'},
  {id:'reverse',tree:'storm',name:'역류',tier:'silver',requires:'reverse',description:'역회전 베기를 쓰면 다음 검 적중 5회의 피해에 ×2배가 적용됩니다. 역회전 베기의 재사용 대기시간이 10% 감소합니다.'},
  {id:'chain',tree:'storm',name:'연쇄',tier:'silver',requires:'accel',description:'회전 가속의 재사용 대기시간이 10% 감소합니다. 적을 맞힐 때마다 남은 대기시간이 0.3초 줄어들며, 적중으로 줄일 수 있는 시간은 재사용 대기시간의 80%까지입니다.'},
  {id:'bloodlust',tree:'storm',name:'피의 갈증',tier:'silver',description:'적을 처치할 때마다 4초 동안 검 회전 속도가 +35% 증가합니다(최대 +175%).'},
  {id:'knockback',tree:'titan',name:'중량',tier:'gold',description:'공격에 맞은 적을 크게 밀쳐냅니다.'},
  {id:'tip',tree:'titan',name:'칼끝 일격',tier:'silver',description:'칼날 끝 20% 부분으로 적을 맞히면 피해에 ×2배가 적용됩니다.'},
  {id:'vampire',tree:'titan',name:'흡혈',tier:'silver',stack:true,max:3,description:'적을 처치할 때마다 최대 체력의 2%를 회복합니다.'},
  {id:'doubleEdge',tree:'titan',name:'쌍날검',tier:'silver',description:'반대쪽에 공격력의 60% 피해를 주는 얇은 칼날이 하나 더 돕니다.'},
  {id:'pursuit',tree:'lance',name:'추격',tier:'silver',requires:['thrust','dash'],description:'찌르기나 돌진 베기를 쓰면 3초 동안 이동 속도가 ×2배가 됩니다. 두 스킬의 재사용 대기시간이 10% 감소합니다.'},
  {id:'execute',tree:'lance',name:'처형',tier:'silver',requires:'thrust',description:'찌르기로 적을 처치할 때마다 찌르기의 남은 대기시간이 3초 줄어듭니다. 찌르기의 재사용 대기시간이 10% 감소합니다.'},
  {id:'riposte',tree:'lance',name:'반격',tier:'silver',description:'적에게 맞는 순간 받는 피해에 ×0.5배가 적용되고, 1초 동안 공격 피해에 ×3배가 적용됩니다. 5초마다 발동할 수 있습니다.'},
  {id:'spoils',tree:'resolve',name:'전리품',tier:'silver',description:'적을 처치할 때마다 5초 동안 최대 체력의 2%만큼 보호막을 얻습니다(최대 20%).'},
  {id:'thorns',tree:'resolve',name:'가시 갑옷',tier:'gold',description:'적과 부딪혀 받는 피해에 ×0.2배가 적용됩니다. 부딪힌 적에게 공격력의 150%에 해당하는 피해를 되돌려 줍니다.'},
  {id:'turretTwin',tree:'titan',name:'포병대',tier:'silver',requires:'turret',description:'검 포탑을 2번까지 충전해 연달아 세울 수 있습니다. 지속시간이 3초 늘어나고 재사용 대기시간이 10% 감소합니다.'},
  {id:'aftershock',tree:'titan',name:'여진',tier:'silver',requires:'slam',description:'내려찍기 0.6초 뒤 같은 자리에 여진이 터져 공격력의 150%에 해당하는 피해를 줍니다. 내려찍기의 재사용 대기시간이 10% 감소합니다.'},
  {id:'wildfire',tree:'storm',name:'들불',tier:'silver',requires:'ignite',description:'불타는 적이 죽으면 주변 가까운 적 둘에게 불이 옮겨 붙습니다.'},
  {id:'frenzy',tree:'storm',name:'칼춤',tier:'silver',requires:'twinBlade',description:'쌍검을 켠 동안 적을 처치하면 지속시간이 0.5초 늘어납니다. 쌍검의 재사용 대기시간이 10% 감소합니다.'},
  {id:'firstBeat',tree:'lance',name:'첫 박자',tier:'silver',description:'3초 동안 검을 맞히지 않으면 다음 적중까지 검 길이가 ×1.5배가 됩니다. 그 상태로 적을 맞히면 2초 동안 공격 피해에 ×3배가 적용됩니다.'},
  {id:'scent',tree:'resolve',name:'경험의 향기',tier:'silver',description:'경험치 결정이 평소의 두 배 거리에서 끌려옵니다. 경험치 획득량이 +25% 증가합니다.'},
  {id:'critEdge',tree:'lance',name:'치명 검식',tier:'silver',description:'검 적중의 치명타 확률이 +20% 증가합니다.'},
  {id:'keenEye',tree:'lance',name:'날카로운 눈',tier:'silver',stack:true,max:3,description:'치명타 확률이 +10% 증가합니다.'},
  {id:'heavyCrit',tree:'titan',name:'급소 가격',tier:'silver',stack:true,max:2,description:'치명타 피해 배율에 +0.5배가 더해집니다.'},
  {id:'critTip',tree:'lance',name:'칼끝 급소',tier:'silver',description:'칼날 끝 20% 부분으로 적을 맞히면 치명타 확률이 +30% 증가합니다.'},
  {id:'critThrust',tree:'lance',name:'정밀 찌르기',tier:'silver',requires:'thrust',description:'찌르기 적중은 언제나 치명타가 됩니다. 찌르기의 재사용 대기시간이 10% 감소합니다.'},
  {id:'breather',tree:'resolve',name:'숨 고르기',tier:'silver',description:'5초 동안 피해를 받지 않았을 때의 체력 재생에 ×3배가 적용됩니다. 매초 최대 체력의 4.5%를 회복합니다.'},

  // Gold: what used to be the rarest tier.
  {id:'turretCommand',tree:'titan',name:'분신 지휘',tier:'prismatic',requires:'turret',description:'검 포탑이 내가 쓰는 스킬을 따라 쓰고, 증강으로 얻은 추가 검도 함께 휘두릅니다.'},
  {id:'tempest',tree:'storm',name:'태풍',tier:'prismatic',requires:'accel',description:'회전 가속을 쓰는 동안 무적이 되고 주변 적을 검 범위까지 끌어당겨 돌진을 끊습니다. 지속시간이 1초 줄어들고 재사용 대기시간이 30% 감소합니다.'},
  {id:'quake',tree:'titan',name:'지각 붕괴',tier:'gold',requires:'giant',description:'거대 검을 켠 동안 검 끝으로 적을 맞히면 충격파가 터져 주변 다른 적에게 공격력의 60%를 줍니다. 거대 검의 재사용 대기시간이 20% 감소합니다.'},
  {id:'colossus',tree:'titan',name:'거상',tier:'gold',description:'최대 체력에 ×1.5배, 검 길이에 ×1.3배가 적용됩니다.'},
  {id:'glassCannon',tree:'titan',name:'유리 대포',tier:'gold',description:'체력은 최대 체력의 75%까지만 채울 수 있습니다. 모든 공격 피해에 ×1.5배가 적용됩니다.'},
  {id:'twin',tree:'lance',name:'쌍아',tier:'gold',requires:'thrust',description:'찌르기의 최대 충전량이 2회 늘어나고 재사용 대기시간이 20% 감소합니다.'},
  {id:'berserk',tree:'lance',name:'광전사',tier:'gold',description:'체력이 60% 이하일 때 공격 피해에 ×1.5배, 30% 이하일 때 ×2.5배, 10% 이하일 때 ×4배가 적용됩니다.'},
  {id:'mirror',tree:'lance',name:'분신',tier:'gold',requires:['blink','thrust','dash'],description:'점멸, 찌르기, 돌진 베기를 쓰면 출발한 자리에 2초 동안 검을 휘두르는 분신을 남깁니다. 분신은 공격력의 80%에 해당하는 피해를 줍니다. 찌르기와 돌진 베기의 재사용 대기시간이 20% 감소합니다.'},
  {id:'immortal',tree:'resolve',name:'불사',tier:'gold',description:'단 1회 치명상을 버팁니다. 체력 1로 5초 동안 무적이 된 뒤 최대 체력 30%를 회복합니다.'},
  {id:'orb',tree:'storm',name:'수호 구슬',tier:'gold',description:'구슬 6개가 몸 주위를 돌며 적에게 공격력의 70% 피해를 주고 적 투사체를 막습니다. 구슬은 닿으면 사라지고 1.5초마다 다시 생깁니다.'},
  {id:'corpseBomb',tree:'titan',name:'시체 폭발',tier:'gold',description:'적을 처치하면 폭발해 주변 적에게 공격력의 200% 피해를 줍니다. 이 폭발로 처치한 적은 다시 폭발하지 않습니다.'},
  {id:'guillotine',tree:'lance',name:'단두대',tier:'gold',description:'보스를 제외한 체력이 20% 이하인 적을 검으로 맞히면 즉시 처치합니다. 공격에 맞아 체력이 20% 이하가 된 적도 즉시 처치합니다.'},
  {id:'blinkStrike',tree:'lance',name:'착지 충격',tier:'gold',requires:'blink',description:'점멸 도착 지점 주변에 충격파가 터져 공격력의 250%에 해당하는 피해를 주고 적을 밀쳐냅니다. 점멸의 재사용 대기시간이 20% 감소합니다.'},
  {id:'debt',tree:'titan',name:'빚진 힘',tier:'gold',description:'주는 피해에 ×1.5배, 회복량에 ×0.5배가 적용됩니다.'},
  {id:'critHeal',tree:'resolve',name:'피의 치명',tier:'gold',description:'치명타 확률이 +25% 증가하고, 치명타로 적을 처치하면 최대 체력의 2%를 회복합니다.'},
  {id:'critChain',tree:'storm',name:'치명 연쇄',tier:'gold',description:'치명타가 나면 그 피해의 50%가 가까운 다른 적 하나에게 튑니다.'},
  {id:'critExecute',tree:'lance',name:'확인 사살',tier:'gold',description:'체력이 50% 이하인 적을 맞히면 치명타 확률이 +25% 증가합니다.'},
  {id:'critShock',tree:'titan',name:'치명 충격',tier:'gold',description:'치명타 확률이 +15% 증가합니다. 치명타를 맞은 적은 크게 밀려나고 0.5초 동안 기절합니다.'},
  {id:'critStreak',tree:'storm',name:'몰아치기',tier:'gold',description:'치명타를 내면 1.5초 동안 치명타 확률이 +30% 증가합니다.'},
  {id:'extraBlade',tree:'storm',name:'추가 검',tier:'gold',description:'같은 크기의 검 1자루가 더 생겨 함께 돕니다. 검의 폭풍과 함께 고르면 검이 모두 합쳐집니다.'},
  {id:'chrono',tree:'resolve',name:'시간 왜곡',tier:'gold',description:'체력이 35% 이하일 때 주변 적과 투사체 이동 속도에 ×0.4배가 적용됩니다. 효과 범위는 바닥에 표시됩니다.'},

  // Prismatic: run-changing.
  {id:'parry',tree:'resolve',name:'반사',tier:'prismatic',description:'검으로 적 투사체를 되받아쳐 날려 보냅니다. 되돌아간 투사체는 내 공격력의 150% 피해를 줍니다.'},
  {id:'orbPrism',tree:'storm',name:'구슬 성좌',tier:'prismatic',needsAugment:'orb',description:'수호 구슬이 12개로 늘어나고 0.75초마다 하나씩 다시 생깁니다. 수호 구슬을 가지고 있을 때만 나옵니다.'},
  {id:'critBurst',tree:'titan',name:'치명 폭발',tier:'prismatic',description:'치명타가 난 자리에서 폭발이 일어나 주변 다른 적에게 공격력 100% 피해를 줍니다 (0.2초 간격)'},
  {id:'critLord',tree:'lance',name:'필살',tier:'prismatic',description:'치명타 확률이 +15% 증가합니다. 치명타 피해에 ×1.5배가 적용됩니다.'},
  {id:'lightning',tree:'storm',name:'연쇄 번개',tier:'prismatic',description:'공격에 적중하면 30% 확률로 가까운 적 3명에게 공격력의 60% 피해를 주는 번개를 떨어뜨립니다.'},
  {id:'bladeStorm',tree:'storm',name:'검의 폭풍',tier:'prismatic',description:'같은 크기의 검 2자루가 더 생깁니다.'},
  {id:'stormLord',tree:'storm',name:'뇌신',tier:'prismatic',description:'1.5초마다 가까운 적 3명에게 공격력의 150% 피해를 주는 벼락을 떨어뜨립니다.'},
  {id:'perpetual',tree:'storm',name:'영구 기관',tier:'prismatic',description:'Q·W·E·R 스킬의 재사용 대기시간이 30% 감소합니다.'},
  {id:'titanForm',tree:'titan',name:'거인화',tier:'prismatic',description:'검 길이와 굵기에 ×1.5배, 모든 공격 피해에 ×2배, 이동 속도에 ×0.85배가 적용됩니다.'},
  {id:'chainReaction',tree:'titan',name:'연쇄 폭발',tier:'prismatic',description:'적을 처치하면 그 자리가 폭발해 주변 적에게 공격력의 200% 피해를 줍니다. 그 폭발로 쓰러진 적은 한 번 더 폭발해 주변에 공격력의 100% 피해를 줍니다.'},
  {id:'stormMath',tree:'storm',name:'폭풍의 계산',tier:'prismatic',description:'검으로 10번 맞힐 때마다 가까운 적 4명에게 벼락이 떨어져 공격력의 140% 피해를 줍니다.'},
  {id:'brink',tree:'resolve',name:'삶과 죽음의 경계',tier:'prismatic',description:'체력이 30% 이하일 때 공격 피해에 ×2배, 받는 피해에 ×0.6배가 적용됩니다. 주는 모든 피해의 5%만큼 체력을 회복합니다.'},
  {id:'guardians',tree:'lance',name:'수호 검진',tier:'prismatic',description:'공격력의 100% 피해를 주는 검 2자루가 넓은 궤도로 주위를 돕니다.'},
  {id:'vampLord',tree:'resolve',name:'흡혈 군주',tier:'prismatic',description:'주는 모든 피해의 2%만큼 체력을 회복합니다. 회복으로 최대 체력을 넘친 양의 절반은 3초 동안 보호막이 됩니다(최대 체력의 12%까지).'},
  {id:'gravity',tree:'resolve',name:'중력장',tier:'prismatic',description:'주변 적 이동 속도에 ×0.6배가 적용되고, 1초마다 공격력의 80%에 해당하는 피해를 줍니다. 일반 적은 검이 닿는 거리에서 붙잡아 몸에 부딪히지 않게 합니다.'},
].concat(BOOK.NEW_AUGMENTS);
// Q W E R skills. Any four different ones can sit on the four keys.
const SKILLS = [
  {id:'reverse',name:'역회전 베기',cooldown:3000,duration:300,description:'검이 반대 방향으로 한 바퀴를 휘두르며 피해에 ×1.5배가 적용되고 맞은 적을 밀쳐냅니다. 검 회전 속도가 빨라질수록 휘두르는 시간이 짧아집니다.'},
  {id:'giant',name:'거대 검',cooldown:5000,duration:3000,description:'3초 동안 검 길이에 ×1.65배, 피해에 ×1.33배가 적용되고 맞은 적을 밀쳐냅니다.'},
  {id:'accel',name:'회전 가속',cooldown:5000,duration:3000,description:'3초 동안 검 회전 속도에 ×2배가 적용됩니다.'},
  {id:'thrust',name:'찌르기',cooldown:3000,duration:350,description:'검을 길게 찌르고 거두며 같은 적을 왕복 한 번씩 공격합니다. 각 공격의 피해에 ×2.4배가 적용되고 맞은 적을 2초 동안 기절시킵니다.'},
  {id:'dash',name:'돌진 베기',cooldown:5500,duration:260,distance:320,invulnerable:660,description:'이동 방향으로 돌진하며 크게 베어 피해에 ×1.8배가 적용되고 맞은 적을 밀쳐냅니다. 돌진 중과 종료 후 0.4초 동안 무적이 됩니다.'},
  {id:'twinBlade',name:'쌍검',cooldown:5000,duration:3000,description:'3초간 같은 크기의 검이 하나 더 돕니다.'},
  {id:'turret',name:'검 포탑',cooldown:6000,duration:6000,description:'6초간 제자리에서 검을 휘두르는 분신 포탑(피해 80%)을 세웁니다.'},
  {id:'boomerang',name:'부메랑',cooldown:2500,duration:900,distance:320,description:'검 하나를 이동 방향으로 던집니다. 피해 150%. 돌아올 때까지 몸 주위의 검이 하나 줄어듭니다.'},
  {id:'slam',name:'내려찍기',cooldown:9000,duration:0,radius:260,description:'주변 땅을 내리쳐 공격력 250% 피해를 줍니다. 돌진 중인 적도 크게 밀쳐내고 3초 동안 50% 느리게 만듭니다.'},
].concat(BOOK.NEW_SKILLS);
const DEFAULT_SKILLS = ['reverse','giant','accel','thrust'];
// D/F summoner-style spells. Players bring two.
const SPELLS = [
  {id:'blink',name:'점멸',cooldown:12000,duration:180,distance:210,description:'이동 방향으로 빠르게 돌진하며 경로의 적을 크게 밀쳐내고 적 투사체를 되돌려 보냅니다. 돌진하는 동안 무적이 됩니다.'},
  {id:'ghost',name:'유체화',cooldown:20000,duration:6000,description:'6초 동안 이동 속도에 ×1.45배가 적용되고 적을 통과하며 몸 충돌 피해를 받지 않습니다.'},
  {id:'heal',name:'회복',cooldown:35000,duration:5000,amount:.3,description:'5초 동안 매초 최대 체력의 6%를 회복합니다.'},
  {id:'ignite',name:'점화',cooldown:20000,duration:7000,burnPower:.6,description:'7초 동안 검에 불이 붙으며, 검에 맞은 적을 3초 동안 불태워 매초 공격력의 60% 피해를 줍니다.'},
  {id:'barrier',name:'방벽',cooldown:30000,duration:10000,amount:.5,description:'10초 동안 최대 체력의 50%만큼 피해를 막는 보호막을 얻습니다.'},
  {id:'exhaust',name:'탈진',cooldown:20000,duration:3000,radius:420,description:'주변 적을 3초 동안 60% 느리게 하고 돌진을 막으며, 그 적이 주는 피해를 40% 줄입니다.'},
  {id:'smite',name:'벼락',cooldown:15000,duration:0,radius:400,description:'가장 가까운 적에게 큰 벼락 (50 + 레벨×10 고정 피해). 그 주변 적 3 + 레벨÷5명에게도 40% 피해가 튑니다.'},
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
// Cumulative XP table for Lv.1..9 (~25 XP avg normal enemy kill, no free map pickups).
// Lv.2: 80 (~3-4 kills), Lv.3: 230 (~1st augment), Lv.6: 1330 (~2nd), Lv.9: 3800 (~3rd).
const LEVEL_XP_TABLE=[0,80,230,470,830,1330,1980,2800,3800];
function xpForLevel(level) {
  const lv=Math.max(1,Math.floor(Number(level)||1));
  if (lv<=LEVEL_XP_TABLE.length) return LEVEL_XP_TABLE[lv-1];
  const k=lv-LEVEL_XP_TABLE.length;
  return 3800+1000*k+100*k*(k+1);
}
function levelForXp(xp) {
  xp=Number(xp);
  if (!Number.isFinite(xp)||xp<=0) return 1;
  for (let i=LEVEL_XP_TABLE.length-1;i>=0;i--) {
    if (xp>=LEVEL_XP_TABLE[i]) {
      if (i<LEVEL_XP_TABLE.length-1) return i+1;
      const extra=xp-3800;
      const k=Math.floor((-11+Math.sqrt(121+extra/25))/2);
      const lv=LEVEL_XP_TABLE.length+Math.max(0,k);
      return xpForLevel(lv+1)<=xp?lv+1:lv;
    }
  }
  return 1;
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
function offerCount(level,bonus=0) {return Math.floor(level/3)+Math.max(0,Math.floor(Number(bonus)||0));}
function available(a,owned,loadout) {
  const kit=kitOf(loadout);
  if (a.requiresAll && !a.requiresAll.every(id=>kit.includes(id))) return false;
  if (a.needsAugment && !(owned||[]).includes(a.needsAugment)) return false;
  if (a.needsMove && !kit.some(id=>MOVERS.includes(id))) return false;
  return rank(owned,a.id)<stackMax(a) && (!a.requires || [].concat(a.requires).some(id=>kit.includes(id)));
}
const MOVERS=['dash','blink','markShot'];
function canChoose(owned,level,id,offer,bonus=0) {
  owned=owned || [];
  const a=AUGMENTS.find(a=>a.id===id);
  if (!a || owned.length>=offerCount(level,bonus) || rank(owned,id)>=stackMax(a)) return false;
  return !!offer && (offer.options || []).includes(id);
}
// `late` is {level, owned}: early transcendent odds are half the late base rate.
function tierOdds(pity,late) {
  if (late&&late.staged&&Array.isArray(late.owned)) {
    const idx=late.owned.length;
    if (idx===0) return {silver:90,gold:10,prismatic:0,transcendent:0};
    if (idx===1) return {silver:15,gold:75,prismatic:10,transcendent:0};
    if (idx===2) return {silver:0,gold:55,prismatic:40,transcendent:5};
  }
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
  const tier=rollTier(pity,random,{level,owned,staged:true});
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
    lengthFlat:.3*n('length'), lengthScale:(has('colossus')?1.3:1)*(has('titanForm')?1.5:1),
    length:(1+.3*n('length'))*(has('colossus')?1.3:1)*(has('titanForm')?1.5:1), width:has('titanForm')?1.5:1,
    giantDuration:3000+1000*n('duration'), giantCooldownCut:0,
    reverseCooldown:.9**((has('xQ01')?1:0)+(has('cyclone')?1:0)+(has('reverse')?1:0)), cycloneDamage:has('cyclone')?1.5:1,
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
    critChance:.2*n('critEdge')+.1*n('keenEye')+(has('critLord')?.15:0)+(has('critShock')?.15:0)+(has('critHeal')?.25:0), critDamage:(2+.5*n('heavyCrit'))*(has('critLord')?1.5:1),
    blinkCooldown:(has('blinkStrike')?.8:1)*(has('xD01')?.7:1), ghostCooldown:has('xD02')?.9:1,
    vampireHeal:.02*n('vampire'), longThrow:1+.25*n('longThrow'), throwSize:1+.15*n('longThrow'), boomerangCooldown:.9**n('longThrow'),
    momentum:1+.2*n('momentum'), momentumDamage:1+.5*n('momentum'), dashCooldown:.9**(n('momentum')+(has('xE02')?1:0)+(has('pursuit')?1:0))*(has('mirror')?.8:1), xpScale:1+.25*(Number(has('harvest'))+Number(has('scent'))), contactTaken:has('thorns')?.2:1,
    damageScale:(has('glassCannon')?1.5:1)*(has('titanForm')?2:1)*(has('debt')?1.5:1),
    healScale:has('debt')?.5:1, magnet:has('scent'),
    thrustCharges:1+2*n('twin')+n('reach')+n('pierce'), extraBlades:(has('extraBlade')?1:0)+(has('bladeStorm')?2:0)+(has('rainbowKing')?2:0),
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
  const gainedLevels=Math.max(0,(level||1)-1);
  return {hpmax:Math.round((100+8*gainedLevels)*mod.hpScale), damage:10+.8*gainedLevels};
}
function resolveDamage(p,amount,now) {
  let shield=p.shieldUntil>now ? p.shield || 0 : 0;
  if (p.hp<=0 || p.invulnerableUntil>now || p.choosingAugment) return {hp:p.hp,shield,reviveUsed:!!p.reviveUsed,invulnerableUntil:p.invulnerableUntil || 0};
  amount=Math.round(amount*modifiers(p.augments).damageTaken);
  // A shield takes the whole hit that breaks it: no overflow reaches health.
  const absorbed=shield>0?amount:0; shield=Math.max(0,shield-amount);
  let hp=p.hp-(amount-absorbed), reviveUsed=!!p.reviveUsed, invulnerableUntil=p.invulnerableUntil || 0;
  let reviveHealAt;
  if (hp<=0 && modifiers(p.augments).immortal && !reviveUsed) {hp=1;reviveUsed=true;invulnerableUntil=now+5000;reviveHealAt=now+5000;}
  // 불사: after the 5s invulnerability the arena heals 30% (see applyAttackOutcome).
  return reviveHealAt?{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil,reviveHealAt}:{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil};
}
function worldLimit(mode) {return mode==='pvp'?3000:2200;}
const CHARGE={speed:520,duration:550,distance:286};
function chargeDestination(x,y,dx,dy,mode){
  const edge=worldLimit(mode)-50;
  const wallX=dx>0?(edge-x)/dx:dx<0?(-edge-x)/dx:Infinity;
  const wallY=dy>0?(edge-y)/dy:dy<0?(-edge-y)/dy:Infinity;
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
const PVE_WAVE_MS = 50000;
function levelToThreat(lv){
  return Math.max(1,Math.ceil((Number(lv)||1)/2));
}
function timeToThreat(elapsedMs){
  return Math.max(1,1+Math.floor(Math.max(0,Number(elapsedMs)||0)/PVE_WAVE_MS));
}
module.exports={worldLimit,hpCap,specFor:BOOK.specFor,CODES:BOOK.CODES,LATE_LEVEL,MOVERS,CAPS,stackMax,CHARGE,chargeDestination,chargeTelegraph,PVP_STEALTH_MS,PVP_EXIT_COOLDOWN_MS,BOSS_BUFF_MS,BOSS_SHIELD_MS,BOSS_PVE_FREE_MS,PVE_WAVE_MS,levelToThreat,timeToThreat,TREES,TIERS,BASE_ODDS,tierOdds,nextPity,AUGMENTS,SKILLS,DEFAULT_SKILLS,validSkills,SPELLS,DEFAULT_SPELLS,validSpells,kitOf,rollOffer,rerollOffer,rank,levelForXp,xpForLevel,PICKUP_COUNT,rollPickupXp,offerCount,canChoose,modifiers,stats,resolveDamage};
