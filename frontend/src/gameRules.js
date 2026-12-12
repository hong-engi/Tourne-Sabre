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
const META=require('./metaTree');
const SYNERGY_MOD=require('./synergies');
const SYNERGIES=SYNERGY_MOD.SYNERGIES;
const SYNERGY_MAP=SYNERGY_MOD.SYNERGY_MAP;
const SYNERGY_TAGS=SYNERGY_MOD.SYNERGY_TAGS;
const synergiesOf=SYNERGY_MOD.synergiesOf;
const synergyCounts=SYNERGY_MOD.synergyCounts;
const synergyTier=SYNERGY_MOD.synergyTier;
const activeSynergies=SYNERGY_MOD.activeSynergies;
const synergyOfferWeight=SYNERGY_MOD.synergyOfferWeight;
// Each offer rolls a rarity. Misses raise the weight of the rarer tiers.
const TIERS = [
  {id:'silver',name:'실버',color:'#c9d4dc'},
  {id:'gold',name:'골드',color:'#f0c36a'},
  {id:'prismatic',name:'자수정',color:'#d6a2ff'},
  {id:'transcendent',name:'초월',color:'#ffffff'},
];
// AUGMENT_PLAN.md: each
// tier past silver keeps a miss counter n (offers since it last appeared);
// its weight is base*(1+n(n+1)p^2/(1+p)) with p its long-run share, so a
// streak of misses as long as its average gap doubles the weight. Silver is
// fixed. Base weights were fitted so the long-run shares hit the targets
// (gold 1 in 2.5, prismatic 1 in 5, transcendent 1 in 12).
const TIER_ODDS = {silver:40.04,gold:36.91,prismatic:16.75,transcendent:6.30};
const ORIGIN_BLESSINGS=Object.fromEntries([
  {id:'originFortune',tier:'transcendent',name:'천운',vals:{},description:'판을 시작할 때 얻을 수 있는 초월 증강 중 하나를 무작위로 얻습니다.'},
  {id:'originRevive',tier:'transcendent',name:'전선 복귀',vals:{heal:.5,push:900},description:'판당 한 번, 죽을 피해를 받으면 제자리에서 최대 체력의 50%로 살아나고 모든 적을 밀쳐냅니다.'},
  {id:'originRecruit',tier:'transcendent',name:'망자 징집',vals:{chance:.1,durationMs:12000,max:3,hpScale:.5},description:'직접 처치한 일반 적이 10% 확률로 12초 동안 아군이 됩니다(최대 3명). 변칙 개체에는 적용되지 않습니다.'},
  {id:'originCluster',tier:'transcendent',name:'별무리',vals:{},description:'실버, 골드, 자수정 가호를 무작위로 하나씩 얻습니다.'},
  {id:'originSpecialist',tier:'transcendent',name:'주특기',vals:{damage:1.35,cooldownCut:.3},description:'해금된 공격 스킬 하나를 골라 시작합니다. 그 스킬의 피해가 1.35배가 되고 재사용 대기시간이 30% 감소합니다.'},
  {id:'originTwin',tier:'prismatic',name:'대칭 검무',vals:{mainPower:.7,twinPower:.7},description:'반대편에 회전 검이 하나 더 돕니다. 두 검은 각각 기존 검 피해의 70%를 줍니다.'},
  {id:'originEscort',tier:'prismatic',name:'엄호 사격',vals:{intervalMs:2000,power:1,range:380},description:'따라다니는 작은 별이 2초마다 주변 적 하나에게 공격력의 100% 피해를 줍니다.'},
  {id:'originSlots',tier:'prismatic',name:'무장 확장',vals:{slots:1,spellSlots:1},description:'이번 판의 스킬 슬롯과 주문 슬롯이 각각 1칸 늘어납니다. 추가 주문은 S로 시전합니다.'},
  {id:'originGravity',tier:'prismatic',name:'천체의 견인',vals:{intervalMs:8000,delayMs:350,power:1.4,radius:240,pull:650},description:'8초마다 검 적중 지점으로 주변 적을 끌어모은 뒤, 그 자리에서 폭발해 공격력의 140% 피해를 줍니다.'},
  {id:'originHaste',tier:'prismatic',name:'속행',vals:{cooldownCut:.1},description:'모든 스킬과 주문의 재사용 대기시간이 10% 감소합니다.'},
  {id:'originBigBlade',tier:'gold',name:'대검',vals:{length:1.25,width:1.25},description:'회전 검의 길이와 굵기가 각각 1.25배가 됩니다.'},
  {id:'originTip',tier:'gold',name:'벼린 칼끝',vals:{fraction:.25,damage:1.8},description:'검날 바깥쪽 25%로 적을 맞히면 1.8배 피해를 줍니다.'},
  {id:'originFrost',tier:'gold',name:'서리날',vals:{slow:.25,durationMs:1500},description:'회전 검에 맞은 적은 1.5초 동안 25% 느려집니다.'},
  {id:'originEscape',tier:'gold',name:'퇴로 확보',vals:{intervalMs:6000,guard:.5,speed:.25,durationMs:1500},description:'적과 부딪히면 피해를 50% 방어하고 1.5초 동안 이동 속도가 25% 증가합니다(6초마다).'},
  {id:'originEmbers',tier:'gold',name:'불씨',vals:{intervalMs:4000,durationMs:2000,every:500,power:.25,radius:105},description:'회전 검으로 적을 처치하면 2초 동안 불이 남습니다. 불 위의 적에게 0.5초마다 공격력의 25% 피해를 줍니다(4초마다).'},
  {id:'originDamage',tier:'silver',name:'화력',vals:{damage:1.2},description:'주는 피해가 1.2배가 됩니다.'},
  {id:'originMaxHp',tier:'silver',name:'강인함',vals:{hpScale:1.25},description:'최대 체력이 25% 증가합니다.'},
  {id:'originSpeed',tier:'silver',name:'경쾌한 발걸음',vals:{movement:.15},description:'이동 속도가 15% 증가합니다.'},
  {id:'originCrit',tier:'silver',name:'정밀',vals:{chance:.1},description:'치명타 확률이 +10%p 증가합니다.'},
  {id:'originGuard',tier:'silver',name:'방호',vals:{damageCut:.15},description:'피해를 15% 방어합니다.'},
].map(def=>[def.id,def]));
const TIER_TARGET = {gold:.4,prismatic:.2,transcendent:1/12};
// Boss kills offer gold or better from their own counters (24:12:5 long run).
const BOSS_ODDS = {silver:0,gold:63.2146,prismatic:26.7468,transcendent:10.0386};
const BOSS_TARGET = {gold:24/41,prismatic:12/41,transcendent:5/41};
const PITY_TIERS = ['gold','prismatic','transcendent'];
const EARLY_RARE_WEIGHT = .5;
const OFFER_TOTAL = 3,BOSS_OFFER_TOTAL = 4,OFFER_MAX_SKILLS = 3;
const CAPS = {};
const DEFAULT_STACK = 3;
// `stack: true` augments can be taken up to `max` times (3 when unset).
// Flat bonuses add up; damage taken multiplies with no cap.
// Everything else can be owned once. `spell` limits an augment to players who
// brought that D/F spell.
const AUGMENTS = [
  {id:'lightWrist',tree:'storm',name:'가벼운 손목',tier:'silver',vals:{movement:.1,conversion:.5,maxSpin:.15},description:'{speed=10%} 빨라집니다. 늘어난 {speed}의 {text=절반만큼 검이 빨리 돌며}, 최대 {spin=15%}까지 빨라집니다.'},
  {id:'bloodiedBlade',tree:'titan',name:'피 묻은 칼날',tier:'silver',vals:{length:.05,durationMs:4000,maxStacks:5},description:'적을 처치할 때마다 4초 동안 검이 {len=+5%} 길어집니다. 최대 5회 중첩됩니다.'},
  {id:'heavySwing',tree:'titan',name:'묵직한 한 방',tier:'silver',vals:{spinCut:.075,damage:.15,pushScale:1.6},description:'검 회전이 {spin=-7.5%} 느려지는 대신 검 피해가 {sword=15%} 늘어납니다. {text=기본 회전 검에 맞은 적을 60% 더 세게 밀어냅니다}.'},
  {id:'ironOrbit',tree:'resolve',name:'철벽 궤도',tier:'gold',vals:{reduction:.03},description:'{text=내 주위를 도는 검 1자루당} 피해를 {guard=3%} 방어합니다. \'부메랑\'으로 던진 검도 포함합니다.'},
  {id:'closeCombat',tree:'titan',name:'초근접 전투',tier:'silver',vals:{scale:1.25},description:'{text=검의 안쪽 절반으로} 적을 맞히면 {sword=1.25배} 피해를 줍니다.'},
  {id:'overloadSpin',tree:'storm',name:'과부하 회전',tier:'gold',vals:{spin:.07},description:'{text=재사용 대기 중인 스킬 1개당} 검이 {spin=7%} 빨리 돕니다.'},
  {id:'decisiveHit',tree:'titan',name:'확정된 일격',tier:'silver',vals:{hits:8,chance:.05},description:'검 치명타 확률이 {swordCrit=5%} 높아집니다. {text=검이 8번 적중할 때마다} 다음 검 적중은 확정 {crit}로 들어갑니다.'},
  {id:'criticalOpening',tree:'titan',name:'치명적 틈새',tier:'gold',vals:{chance:.15,allChance:.15},description:'치명타 확률이 {crit=15%} 높아집니다. {text=기절하거나 느려진 적}에게는 치명타 확률이 {crit=15%} 더 높아집니다.'},
  {id:'bleedingEdge',tree:'titan',name:'핏빛 칼날',tier:'gold',vals:{chance:.10,power:.15,durationMs:3000},description:'검 치명타 확률이 {swordCrit=10%} 높아집니다. 검 {crit}에 맞은 적은 {text=3초 동안 매초} {atk=15%}에 해당하는 {text=출혈 피해}를 받습니다.'},
  {id:'critHarvest',tree:'storm',name:'치명타 수확',tier:'silver',vals:{chance:.10,refundMs:150},description:'검 치명타 확률이 {swordCrit=10%} 높아집니다. 검 {crit}가 적중하면 {text=재사용 대기시간이 가장 많이 남은 스킬}의 대기시간이 {cd=0.15초} 줄어듭니다.'},
  {id:'overkill',tree:'titan',name:'과잉 살상',tier:'prismatic',vals:{power:.35,targets:2},description:'적을 처치할 때 {text=초과 피해의 35%}를 {text=가장 가까운 적 최대 2명}에게 나눠 줍니다. 튕긴 피해는 이 효과를 다시 발동시키지 않습니다.'},
  {id:'deathSentence',tree:'titan',name:'사형 선고',tier:'silver',vals:{hpBelow:.5,damage:1.25},description:'{hp} {text=50% 이하인 보스나 정예}에게 {damage=1.25배} 피해를 줍니다.'},
  {id:'battleRhythm',tree:'titan',name:'전투의 리듬',tier:'gold',vals:{windowMs:5000,hits:3,durationMs:4000,damage:.15},description:'{text=5초 안에 검이 3번 적중하면} 4초 동안 주는 피해가 {damage=15%} 늘어납니다.'},
  {id:'bloodPrice',tree:'titan',name:'피의 대가',tier:'gold',vals:{hpStep:.1,chance:.02,allChance:.15},description:'치명타 확률이 {crit=15%} 높아집니다. 잃은 {hp} {text=10%마다} 치명타 확률이 {crit=2%} 더 높아집니다.'},
  {id:'spin',tree:'storm',name:'날쌘 궤도',tier:'silver',stack:true,max:99,vals:{speed:.15},description:'검이 {spin=15%} 빨리 돕니다.'},
  {id:'haste',tree:'storm',name:'신속한 시전',tier:'silver',stack:true,max:99,vals:{cooldownCut:.05},description:'모든 스킬의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'top',tree:'storm',name:'팽이',tier:'silver',vals:{bonus:.4,stillSpeed:20,rampMs:1500,decayMs:5000},description:'{text=가만히 서 있으면} 1.5초에 걸쳐 {text=검 회전과 주는 피해가 1.4배}로 늘어납니다. 움직이면 5초에 걸쳐 사라집니다.'},
  {id:'cyclone',tree:'storm',name:'회오리 베기',tier:'silver',requires:'reverse',vals:{cooldownCut:.05,damage:1.25,lengthBonus:1},description:'\'역회전 베기\'를 쓰면 {text=1회전 동안} 검날이 최대 {len=100%} 길어지고 굵어지며 {sword=1.25배} 피해를 줍니다.\n{cd=-5%}'},
  {id:'length',tree:'titan',name:'장검',tier:'silver',stack:true,max:99,vals:{length:.15},description:'검이 {len=15%} 길어지고 굵어집니다.'},
  {id:'duration',tree:'titan',name:'거인의 호흡',tier:'silver',requires:'giant',vals:{giantMs:1000,cooldownCut:.05},description:'\'거대 검\'의 {text=지속시간이 1초 늘어납니다}. 거대 검의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'reach',tree:'lance',name:'긴 창끝',tier:'silver',stack:true,max:2,requires:'thrust',vals:{range:.75,cooldownCut:.05},description:'\'찌르기\'의 {text=사거리가 75%} 늘어납니다. 찌르기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'pierce',tree:'lance',name:'예리한 일격',tier:'silver',stack:true,max:2,requires:'thrust',vals:{damage:.25,cooldownCut:.05},description:'\'찌르기\' 피해가 {damage=25%} 늘어납니다. 찌르기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'runner',tree:'lance',name:'질주 칼날',tier:'silver',vals:{base:.1,bonus:.4,fullSpeed:420},description:'검이 {len=10~50%} 길어지며, {text=느리게 움직일수록} 더 길어집니다.'},
  {id:'fleet',tree:'resolve',name:'가벼운 발',tier:'silver',stack:true,max:4,vals:{movement:.13},description:'{speed=13%} 빨라집니다.'},
  {id:'armor',tree:'resolve',name:'단단한 피부',tier:'silver',stack:true,max:3,vals:{damageCut:.05},description:'피해를 {guard=5%} 방어합니다.'},
  {id:'harvest',tree:'resolve',name:'수확의 칼날',tier:'silver',vals:{xp:1.25},description:'{text=검에 닿은 경험치 결정도 획득}하며, {text=경험치 획득량이 1.25배}가 됩니다.'},
  {id:'longThrow',tree:'storm',name:'먼 비행',tier:'silver',stack:true,max:2,requires:'boomerang',vals:{distance:.25,size:.15,cooldownCut:.05},description:'\'부메랑\'이 {text=날아가는 거리가 25%, 크기가 15%} 증가합니다. 부메랑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'momentum',tree:'lance',name:'가속 돌진',tier:'silver',stack:true,max:2,requires:'blink',vals:{distance:.2,damage:.25,cooldownCut:.05},description:'\'돌진 베기\'의 {text=이동 거리가 20%}, 피해가 {damage=25%} 늘어납니다. 돌진 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'reverse',tree:'storm',name:'역류',tier:'silver',requires:'reverse',vals:{cooldownCut:.05,hits:5,damage:1.5},description:'\'역회전 베기\'를 쓰면 {text=이후 5번의 검 적중}이 {sword=1.5배} 피해를 줍니다. 역회전 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'chain',tree:'storm',name:'연쇄',tier:'silver',requires:'accel',vals:{cooldownCut:.05,hitMs:150,budget:.8},description:'\'회전 가속\' 동안 적을 맞힐 때마다 회전 가속의 남은 재사용 대기시간이 {cd=0.15초} 줄어듭니다({text=최대 80%}).\n{cd=-5%}'},
  {id:'bloodlust',tree:'storm',name:'피의 갈증',tier:'silver',vals:{spin:.1,durationMs:4000,max:5},description:'{text=적을 처치할 때마다} 4초 동안 검이 {spin=10%} 빨리 돕니다({text=최대 5회 중첩}).'},
  {id:'knockback',tree:'titan',name:'중량',tier:'gold',vals:{force:600,cooldownMs:2000},description:'검 공격에 맞은 적을 {text=더 세게 밀쳐냅니다}. {text=같은 적에게는 2초마다} 발동합니다.'},
  {id:'tip',tree:'titan',name:'칼끝 일격',tier:'silver',vals:{damage:1.5},description:'{text=칼날 끝부분으로} 적을 맞히면 {sword=1.5배} 피해를 줍니다.'},
  {id:'vampire',tree:'titan',name:'피의 수확',tier:'silver',stack:true,max:3,vals:{heal:.005},description:'{text=적을 처치할 때마다} {hp=0.5%}를 회복합니다.'},
  {id:'doubleEdge',tree:'titan',name:'쌍날검',tier:'silver',vals:{power:.3,size:0.65,orbit:.175},description:'{text=더 작은 검이 하나 더} 돌며 {atk=30%} 피해를 줍니다.'},
  {id:'pursuit',tree:'lance',name:'추격 찌르기',tier:'silver',requires:'thrust',vals:{cooldownCut:.05,durationMs:3000,movement:1.25},description:'\'찌르기\'를 쓰면 {text=3초 동안} {speed=1.25배} 빨라집니다. 찌르기의 {cd=5%} 감소합니다.'},
  {id:'pursuitDash',tree:'lance',name:'추격 돌진',tier:'silver',requires:'blink',vals:{cooldownCut:.05,durationMs:3000,movement:1.5},description:'\'돌진 베기\'를 쓰면 {text=3초 동안} {speed=1.5배} 빨라집니다. 돌진 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'execute',tree:'lance',name:'처형',tier:'silver',requires:'thrust',vals:{charges:1,refundPct:.3},description:'\'찌르기\'로 {text=적을 처치할 때마다} 찌르기의 남은 재사용 대기시간이 {cd=30%} 감소합니다.'},
  {id:'riposte',tree:'lance',name:'반격',tier:'silver',vals:{taken:.75,cooldownMs:5000,windowMs:1000,damage:1.5},description:'{text=적에게 맞는 순간} 그 피해를 {guard=25%} 방어하고 {text=1초 동안 내 기본 검과 \'검 포탑\'의 기본 검으로} {sword=1.5배} 피해를 줍니다. 5초마다 발동할 수 있습니다.'},
  {id:'spoils',tree:'resolve',name:'전리품',tier:'silver',vals:{shield:.01,max:.1,ms:5000},description:'{text=적을 처치할 때마다} 5초 동안 {shield=1%}를 얻습니다({text=최대 10%}).'},
  {id:'thorns',tree:'resolve',name:'가시 갑옷',tier:'gold',vals:{power:.75,contactTaken:.2,contactKnockback:.2},description:'{text=적과 부딪히면} 충돌 피해를 {guard=80%} 방어하고 {text=80% 덜 밀려납니다}. 부딪힌 적에게 {atk=75%} 피해를 되돌려 줍니다.'},
  {id:'untouchable',tree:'resolve',name:'불가침',tier:'prismatic',vals:{gap:5,hpScale:1.1},description:'{text=돌진 중인 적을 제외}하면 적을 밀어내 간격을 유지하고, 서로 {text=접촉 피해를 주고받지 않습니다}. 최대 {hp=1.1배}로 늘어납니다.'},
  {id:'turretTwin',tree:'titan',name:'포병대',tier:'silver',requires:'turret',vals:{cooldownCut:.05,durationMs:3000,charges:2,turrets:2},description:'\'검 포탑\'의 {text=지속시간이 3초} 늘어나고 {text=최대 포탑 수가 1개} 늘어납니다. 검 포탑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'aftershock',tree:'titan',name:'여진',tier:'silver',requires:'slam',vals:{cooldownCut:.05,firstMs:600,secondMs:1200,radius:170,power:.75,push:600},description:'\'내려찍기\' 이후 같은 자리에 {text=여진이 두 번} 터져 각각 {atk=75%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'wildfire',tree:'storm',name:'들불',tier:'silver',requires:'ignite',vals:{targets:2,radius:220,cooldownCut:.05},description:'불타는 적이 죽으면 {text=주변 가까운 적 둘에게 불이 옮겨 붙습니다}. \'점화\'의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'frenzy',tree:'storm',name:'칼춤',tier:'silver',requires:'twinBlade',vals:{cooldownCut:.05,extendMs:500},description:'\'쌍검\'을 켠 동안 {text=적을 처치하면 지속시간이 0.5초 늘어납니다}. 쌍검의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'firstBeat',tree:'lance',name:'첫 박자',tier:'silver',vals:{intervalMs:8000,windowMs:2000,length:1.25,damage:1.5},description:'{text=8초마다} 첫 박자가 준비되어 {text=다음 검 적중까지} 검이 {len=1.25배} 길어집니다. 그 상태로 적을 맞히면 2초 동안 {sword=1.5배} 피해를 줍니다.'},
  {id:'scent',tree:'resolve',name:'경험의 향기',tier:'silver',vals:{xp:1.25,pull:3},description:'경험치 결정이 {text=평소의 3배 거리}에서 끌려옵니다. {text=경험치 획득량이 1.25배}가 됩니다.'},
  {id:'critEdge',tree:'lance',name:'치명 검식',tier:'silver',vals:{chance:.1},description:'검 치명타 확률이 {swordCrit=10%} 높아집니다.'},
  {id:'keenEye',tree:'lance',name:'날카로운 눈',tier:'silver',stack:true,max:3,vals:{allChance:.05},description:'모든 피해 치명타 확률이 {crit=5%} 높아집니다.'},
  {id:'heavyCrit',tree:'titan',name:'급소 가격',tier:'silver',vals:{chance:.05,critDamage:.13},description:'검 치명타 확률이 {swordCrit=5%} 높아지고 치명타 피해가 {critDmg=13%} 늘어납니다.'},
  {id:'critTip',tree:'lance',name:'칼끝 급소',tier:'silver',vals:{chance:.15,baseChance:.1},description:'검 치명타 확률이 {swordCrit=10%} 높아집니다. {text=칼날 끝부분으로} 적을 맞히면 검 치명타 확률이 {swordCrit=15%} 더 높아집니다.'},
  {id:'critThrust',tree:'lance',name:'정밀 찌르기',tier:'gold',requires:'thrust',vals:{cooldownCut:.1},description:'\'찌르기\'가 {text=확정} {crit}로 들어갑니다. 찌르기의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'breather',tree:'resolve',name:'숨 고르기',tier:'silver',vals:{regen:.03},description:'{text=체력 재생이 3배}가 됩니다.'},
  
  {id:'turretCommand',tree:'titan',name:'분신 지휘',tier:'prismatic',requires:'turret',vals:{skillPower:.6},description:'\'검 포탑\'이 {text=내 추가 검과 스킬을 함께 사용합니다}. 포탑이 쓰는 스킬은 60% 위력으로 들어갑니다.'},
  {id:'tempest',tree:'storm',name:'태풍',tier:'prismatic',requires:'accel',vals:{cooldownCut:.15,durationCutMs:1000},description:'\'회전 가속\'의 지속시간이 1초 줄어드는 대신, {text=켜진 동안 무적이 되며 주변 적을 끌어당깁니다}. 회전 가속의 재사용 대기시간이 {cd=15%} 감소합니다.'},
  {id:'quake',tree:'titan',name:'지각 붕괴',tier:'gold',requires:'giant',vals:{cooldownCut:.1,radius:110,power:.3},description:'\'거대 검\'을 켠 동안 {text=검 끝으로 적을 맞히면} 충격파가 일어나 {atk=30%} 피해를 줍니다. 거대 검의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'colossus',tree:'titan',name:'거상',tier:'gold',vals:{lengthScale:1.15,hpScale:1.25},description:'최대 체력이 {hp=1.25배}로 늘고 검이 {len=1.15배} 길어집니다.'},
  {id:'glassCannon',tree:'titan',name:'유리 대포',tier:'gold',vals:{hpCap:.7,damage:1.25},description:'{hp} {text=상한이 70%로 제한}되는 대신 모든 피해가 {damage=1.25배}로 늘어납니다.'},
  {id:'twin',tree:'lance',name:'쌍아',tier:'gold',requires:'thrust',vals:{cooldownCut:.15,charges:2},description:'\'찌르기\'의 최대 충전량이 2회 늘어납니다. 찌르기의 재사용 대기시간이 {cd=15%} 감소합니다.'},
  {id:'berserk',tree:'lance',name:'광전사',tier:'gold',vals:{hp1:.6,damage1:1.25,hp2:.3,damage2:1.75,hp3:0.15,damage3:2.5},description:'체력이 {text=60% 이하}이면 1.25배, {text=30% 이하}이면 1.75배, {text=15% 이하}이면 2.5배 피해를 줍니다.'},
  {id:'mirror',tree:'lance',name:'분신 찌르기',tier:'gold',requires:'thrust',vals:{cooldownCut:.1},description:'\'찌르기\'나 돌격을 쓰면 {text=출발한 자리에} 2초 동안 {text=검을 휘두르는 분신}을 남깁니다. 분신은 {atk=80%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'mirrorDash',tree:'lance',name:'분신 돌진',tier:'gold',requires:'blink',vals:{cooldownCut:.1},description:'\'돌진 베기\'를 쓰면 {text=출발한 자리에} 2초 동안 {text=검을 휘두르는 분신}을 남깁니다. 분신은 {atk=80%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'immortal',tree:'resolve',name:'불사',tier:'gold',vals:{invulnerableMs:5000,heal:.15},description:'{text=단 한 번}, {text=죽기 직전 5초 동안 무적}이 된 뒤 {hp=15%}를 회복합니다.'},
  {id:'orb',tree:'storm',name:'수호 구슬',tier:'gold',vals:{count:6,orbit:52,diameter:22,power:.35,regenMs:1500},description:'{text=구슬 6개}가 몸 주위를 돌며 적에게 {atk=35%} 피해를 주고 {text=적 투사체를 막습니다}. 구슬은 1.5초마다 다시 소환됩니다.'},
  {id:'corpseBomb',tree:'titan',name:'시체 폭발',tier:'gold',vals:{power:1,radius:120},description:'{text=적을 처치하면 폭발}해 주변 적에게 {atk=100%} 피해를 줍니다. 폭발로 처치한 적은 다시 폭발하지 않습니다.'},
  {id:'guillotine',tree:'lance',name:'단두대',tier:'gold',vals:{hpBelow:.2},description:'{hp} {text=20% 이하인 적}을 검으로 맞히면 {text=즉시 처치}합니다. ({text=보스 제외})'},
  {id:'blinkStrike',tree:'lance',name:'착지 충격',tier:'gold',requires:'blink',vals:{cooldownCut:.1,radius:140,power:1.25,push:1100},description:'\'돌진 베기\' {text=도착 지점 주변에 충격파}가 터져 {atk=125%} 피해를 주고 적을 밀쳐냅니다.\n{cd=-10%}'},
  {id:'dashReflect',tree:'resolve',name:'돌진 반사',tier:'silver',requires:'blink',vals:{cooldownCut:.05},description:'\'돌진 베기\' 중 {text=날아오는 적 투사체를 되돌려 보냅니다}. 돌진 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'debt',tree:'titan',name:'빚진 힘',tier:'gold',vals:{damage:1.25,heal:.5},description:'{hp} {text=회복량이 절반}이 되는 대신 모든 피해가 {damage=1.25배}로 늘어납니다.'},
  {id:'critHeal',tree:'resolve',name:'피의 치명',tier:'gold',vals:{chance:.15,heal:.015},description:'{crit}로 {text=적을 처치하면} {hp=1.5%}를 회복합니다. 검 치명타 확률이 {swordCrit=15%} 높아집니다.'},
  {id:'critChain',tree:'storm',name:'치명 연쇄',tier:'gold',vals:{allChance:.15,power:.25,radius:200,targets:2},description:'치명타 확률이 {crit=15%} 높아집니다. {crit}가 터지면 {text=피해의 25%가 가까운 다른 적 2명에게 튑니다}.'},
  {id:'critExecute',tree:'lance',name:'확인 사살',tier:'gold',vals:{hpBelow:.3,chance:.25},description:'{hp} {text=30% 이하인 적}에게는 검 치명타 확률이 {swordCrit=25%} 높아집니다.'},
  {id:'critShock',tree:'titan',name:'치명 충격',tier:'gold',vals:{chance:.15,push:700,staggerMs:300,stunMs:500,cooldownMs:4000},description:'검 치명타 확률이 {swordCrit=15%} 높아집니다. {crit}를 맞은 적은 크게 밀려나고 {text=0.5초 동안 기절}합니다. (적마다 {cd} 4초)'},
  {id:'extraBlade',tree:'storm',name:'위성 검',tier:'prismatic',vals:{blades:1},description:'같은 크기의 {text=검 1자루가 더 생겨} 함께 돕니다.'},
  {id:'smite',tree:'storm',name:'벼락',tier:'silver',vals:{intervalMs:8000,radius:400,power:2.25,forks:3,forkRadius:260,forkPower:.4},description:'8초마다 가장 가까운 적에게 큰 벼락을 내려 {atk=225%} 피해를 주고, 그 주변 적 3명에게도 {atk=90%} 피해를 줍니다.'},
  {id:'chrono',tree:'resolve',name:'시간 왜곡',tier:'gold',vals:{hpBelow:.35,speed:.4,radius:380},description:'{hp} {text=35% 이하}일 때 주변 적과 투사체가 {slow=60%} 느려집니다.'},

  {id:'parry',tree:'resolve',name:'반사',tier:'prismatic',vals:{power:.75,speed:1.3,batSpeed:400,batMs:1500,flightMs:2000},description:'검으로 {text=적 투사체를 되받아칠 수 있습니다}. 반사된 투사체는 내 {atk=75%} 피해를 줍니다.'},
  {id:'orbPrism',tree:'storm',name:'구슬 성좌',tier:'prismatic',needsAugment:'orb',vals:{count:12,regenMs:750},description:'\'수호 구슬\'이 {text=12개로 늘어나며}, {text=소환 시간이 0.75초}로 감소합니다.'},
  {id:'orbVolley',tree:'storm',name:'별무리 사격',tier:'transcendent',needsAugment:'orbPrism',vals:{regenMs:400,power:.7,range:480,speed:720,flightMs:900},description:'수호 구슬이 0.4초마다 하나씩 생깁니다. 구슬이 {text=12개로 가득 차 있으면} 새 구슬을 가까운 적에게 발사해 {atk=70%} 피해를 줍니다.'},
  {id:'critBurst',tree:'titan',name:'치명 폭발',tier:'prismatic',vals:{chance:.25,power:.5,radius:120,intervalMs:200},description:'검 치명타 확률이 {swordCrit=25%} 높아집니다. {crit}가 {text=난 자리에서 폭발}이 일어나 주변 다른 적에게 {atk=50%} 피해를 줍니다. ({cd} 0.2초)'},
  {id:'critLord',tree:'lance',name:'필살',tier:'prismatic',vals:{chance:.25,critDamage:1.25},description:'검 치명타 확률이 {swordCrit=25%} 높아지고 치명타 피해가 {critDmg=1.25배}로 늘어납니다.'},
  {id:'critConversion',tree:'lance',name:'결정타',tier:'prismatic',vals:{minSwordCrit:.2,critDamage:1.25},description:'{swordCrit}이 {text=모든 피해에 적용}되고, 치명타 피해가 {critDmg=1.25배}로 늘어납니다.'},
  {id:'thornBastion',tree:'resolve',name:'가시 성채',tier:'prismatic',needsAugment:'thorns',vals:{contactTaken:.1,contactKnockback:0,power:1.5,push:1050,staggerMs:450},description:'적과 부딪히면 충돌 피해를 {guard=90%} 방어하고 {text=밀려나지 않습니다}. 부딪힌 적을 크게 밀쳐내며 {atk=150%} {text=피해를 되돌려 줍니다}.'},
  {id:'lightning',tree:'storm',name:'연쇄 번개',tier:'prismatic',vals:{chance:.15,radius:260,targets:3,power:.3},description:'공격이 적중하면 {text=15% 확률로 가까운 적 3명}에게 {atk=30%} 피해를 주는 번개를 떨어뜨립니다.'},
  {id:'bladeStorm',tree:'storm',name:'검의 폭풍',tier:'prismatic',vals:{blades:2},description:'같은 크기의 {text=검 2자루가 더 생깁니다}.'},
  {id:'stormLord',tree:'storm',name:'뇌신',tier:'prismatic',vals:{intervalMs:1500,targets:3,power:.75,radius:380},description:'{text=1.5초마다 가까운 적 3명}에게 {atk=75%} 피해를 주는 벼락을 떨어뜨립니다.'},
  {id:'perpetual',tree:'storm',name:'영구 기관',tier:'prismatic',vals:{cooldownCut:.15},description:'모든 스킬의 재사용 대기시간이 {cd=15%} 감소합니다.'},
  {id:'titanForm',tree:'titan',name:'거인화',tier:'prismatic',vals:{lengthScale:1.3,width:1.5,movement:.85,damage:1.25},description:'{speed=0.85배}로 줄어드는 대신 검이 {len=1.3배} 길어지고 모든 피해가 {damage=1.25배}로 늘어납니다.'},
  {id:'chainReaction',tree:'titan',name:'연쇄 폭발',tier:'prismatic',vals:{power:1,secondPower:.5,radius:130},description:'처치한 적이 폭발해 주변에 {atk=100%} 피해를 줍니다. {text=폭발로 처치한 적도 한 번만 폭발}해 {atk=50%} 피해를 줍니다.'},
  {id:'stormMath',tree:'storm',name:'폭풍의 계산',tier:'prismatic',vals:{hits:10,targets:5,power:.75,radius:300},description:'{text=검이 10번 적중할 때마다} 가까운 적 5명에게 벼락이 떨어져 {atk=75%} 피해를 줍니다.'},
  {id:'brink',tree:'resolve',name:'삶과 죽음의 경계',tier:'prismatic',vals:{hpBelow:.3,damage:1.25,taken:.6,heal:.025},description:'{hp} {text=30% 이하}일 때 피해를 {guard=40%} 방어하고 {damage=1.25배} 피해를 주며, {text=주는 모든 피해의 2.5%}만큼 {hp}을 회복합니다.'},
  {id:'guardians',tree:'lance',name:'수호 검진',tier:'prismatic',vals:{power:1,radius:150,length:80},description:'{text=넓은 궤도를 반대로 도는 짧은 검 2자루}를 추가합니다.'},
  {id:'vampLord',tree:'resolve',name:'흡혈 군주',tier:'prismatic',vals:{lifesteal:.01,shieldShare:.5,shieldCap:.12},description:'{text=주는 모든 피해의 1%}만큼 {hp}을 회복합니다. 회복으로 최대 {hp}을 {text=넘친 양의 절반}은 {shield}이 됩니다(최대 {shield=12%}까지).'},
  {id:'gravity',tree:'resolve',name:'중력장',tier:'prismatic',vals:{radius:320,slow:.6,intervalMs:1000,power:.4},description:'주변 적을 {slow=40%} 느리게 하고 {text=1초마다} {atk=40%} 피해를 줍니다.'},
  {id:'relentless',tree:'lance',name:'무자비한 추격',tier:'gold',vals:{slow:.7,slowMs:2000},description:'{text=체력이 가득 찬 적을 검으로 맞히면} {text=확정 치명타}가 터지고 2초간 {slow=30%} 느려집니다.'},
  {id:'hardShell',tree:'resolve',name:'단단한 껍질',tier:'gold',vals:{speed:.5,durationMs:1000},description:'{shield}이 있는 동안 {text=적에게 밀려나지 않습니다}. {shield}이 {text=깨지거나 사라지면} 1초 동안 {speed=1.5배} 빨라집니다.'},
  {id:'shardMail',tree:'resolve',name:'파편 갑주',tier:'silver',vals:{radius:260,push:900,stunMs:800},description:'{shield}이 {text=깨지거나 사라지면} 주변 적을 밀쳐내고 {text=0.8초 동안 기절}시킵니다.'},
  {id:'bodyBash',tree:'lance',name:'몸통 박치기',tier:'gold',requires:['dash','blink'],vals:{power:.75,push:900},description:'{text=돌진}이나 \'돌격\' 중 적과 부딪히면 {text=충돌 피해를 막고} 적에게 {atk=75%} 피해를 주며 밀쳐냅니다({text=돌진}당 적마다 한 번).'},
  {id:'moveShot',tree:'lance',name:'기동 사격',tier:'silver',needsMove:true,vals:{damage:.25},description:'\'돌진 베기\'를 쓰면 {text=다음에 나가는 공격 스킬}의 피해가 {damage=+25%} 늘어납니다.'},
  {id:'manaLoop',tree:'storm',name:'마력 순환',tier:'silver',vals:{refundMs:500},description:'{text=주문을 쓸 때마다} 모든 스킬의 남은 재사용 대기시간이 {cd=0.5초} 줄어듭니다.'},
  {id:'doubleCast',tree:'storm',name:'이중 시전',tier:'prismatic',vals:{chance:.3},description:'스킬을 쓰면 {text=30% 확률로 재사용 대기시간이 즉시 초기화}됩니다.'},
  {id:'warLord',tree:'storm',name:'전장의 지배자',tier:'gold',vals:{radius:360,push:1100,durationMs:5000,rate:2},description:'{text=레벨이 오를 때마다} 주변 적을 밀쳐내고, 5초 동안 모든 스킬의 {cd} {text=회복 속도가 2배}가 됩니다.'},
  {id:'comboRhythm',tree:'storm',name:'연타 리듬',tier:'silver',vals:{windowMs:1200,spin:.035,durationMs:2000,max:4},description:'같은 적을 1.2초 안에 다시 맞힐 때마다 2초 동안 검이 {spin=+3.5%} 빨리 돕니다. 최대 +14%까지 중첩됩니다.'},
  {id:'quickStart',tree:'storm',name:'급발진',tier:'gold',vals:{spin:.3},description:'스킬을 쓰면 {text=다음 한 바퀴 동안} 검이 {spin=30%} 빨리 돕니다.'},
  {id:'recoilSpin',tree:'storm',name:'반동 회전',tier:'gold',vals:{spin:.2,durationMs:1000,intervalMs:1500},description:'{text=적을 밀쳐내면} {text=검의 회전 방향이 반대로} 바뀌고 1초 동안 검이 {spin=20%} 빨리 돕니다. 1.5초마다 발동합니다.'},
  {id:'offsetOrbit',tree:'titan',name:'편심 궤도',tier:'silver',vals:{front:.2,back:.1},description:'{text=검 궤도가 이동 방향으로 치우쳐}, 앞쪽을 지날 때는 {len=20%} 길어지고 뒤쪽을 지날 때는 {len=-10%} 짧아집니다.'},
  {id:'ellipseSlash',tree:'titan',name:'타원 베기',tier:'silver',vals:{side:.25,ahead:.15},description:'{text=검이 타원을 그리며 돌아}, 좌우를 지날 때는 {len=25%} 길어지고 앞뒤를 지날 때는 {len=-15%} 짧아집니다.'},
  {id:'halfSwing',tree:'titan',name:'반바퀴 강타',tier:'silver',vals:{damage:.15},description:'{text=검이 반 바퀴 돌 때마다} 다음 적중 1회의 피해가 {sword=15%} 늘어납니다.'},
  {id:'windlessZone',tree:'resolve',name:'무풍 지대',tier:'gold',vals:{intervalMs:1500,range:300},description:'{text=1.5초마다} 검이 일으킨 바람이 가까운 {text=적 투사체 1개를 튕겨냅니다}.'},
  {id:'centripetal',tree:'titan',name:'구심력 베기',tier:'gold',vals:{pull:.25,damage:.1},description:'검에 맞은 적을 {len=25%}만큼 궤도 안쪽으로 끌어옵니다. 끌려온 적에게 주는 다음 검 피해가 {sword=+10%} 늘어납니다.'},
  {id:'fanAfterimage',tree:'storm',name:'부채꼴 잔상',tier:'gold',vals:{power:.15,durationMs:200,spacingMs:50,guardMs:300},description:'검이 지나간 자리에 {text=0.2초간 잔상}을 남겨 {atk=15%} 피해를 줍니다(검 한 자루가 한 바퀴 돌 때 적마다 한 번).'},
  {id:'gearShift',tree:'storm',name:'기어 변속',tier:'gold',vals:{intervalMs:5000,spin:.2,damage:.2},description:'5초마다 검이 {spin=20%} 빨라지는 고속 기어와 검 피해가 {sword=20%} 늘어나는 묵직한 기어를 번갈아 씁니다.'},
  {id:'twinOrbit',tree:'titan',name:'쌍궤도',tier:'gold',vals:{turns:3,length:1.3,damage:1.15},description:'검이 {text=3바퀴마다 1바퀴는 바깥 궤도로} 크게 돌아, 그 바퀴 동안 검이 {len=1.3배} 길어지고 {sword=1.15배} 피해를 줍니다.'},
  {id:'accelPedal',tree:'storm',name:'가속 페달',tier:'silver',vals:{spin:.03,intervalMs:1000,max:.3},description:'{text=피해를 받지 않는 동안} 1초마다 검이 {spin=3%} 빨리 돕니다(최대 30%, {text=피해를 받으면 초기화}).'},
  {id:'frictionHeat',tree:'storm',name:'마찰열',tier:'silver',vals:{hits:10,radius:200,power:.6,burn:.25,burnMs:2000},description:'{text=검이 10번 적중할 때마다} 주변에 {text=화염 폭발}이 일어나 {atk=60%} 피해를 주고, 2초 동안 매초 {atk=25%} 화상 피해를 줍니다.'},
  {id:'straightLunge',tree:'lance',name:'직선 궤적',tier:'gold',vals:{intervalMs:4000,damage:1.5,reachMs:250,reach:.4},description:'{text=4초마다 다음 검 적중 1회}는 검이 적 쪽으로 짧게 찔러 들어가 {sword=1.5배} 피해를 줍니다.'},
  {id:'allRoundSlash',tree:'storm',name:'사방 베기',tier:'silver',vals:{intervalMs:6000,durationMs:300},description:'6초마다 검이 {text=0.3초 동안 한 바퀴}를 빠르게 돕니다.'},
  {id:'centerShift',tree:'titan',name:'무게 중심 이동',tier:'silver',vals:{length:.1,spin:.05,stillSpeed:20},description:'{text=멈춰 있으면} 검이 {len=+10%} 길어지고, {text=이동 중에는} {spin=+5%} 빨리 돕니다.'},
  {id:'crescentOrbit',tree:'titan',name:'초승달 궤도',tier:'silver',vals:{length:.1,spin:.2},description:'검이 {text=앞쪽 반원을 지날 때}는 {len=10%} 길어지고, {text=뒤쪽 반원을 지날 때}는 {spin=20%} 빨리 돕니다.'},
  {id:'vacuumSpin',tree:'resolve',name:'진공 회전',tier:'prismatic',vals:{pullSpeed:160,damage:1.18},description:'검 궤도 안쪽의 적이 계속 검 쪽으로 끌려오며, 끌려오는 동안 검에 {sword=1.18배} 피해를 받습니다.'},
  {id:'refluxBlade',tree:'storm',name:'역류하는 칼날',tier:'gold',vals:{hits:8,power:1,rewindMs:140},description:'{text=검이 8번 적중할 때마다} {text=반 바퀴 되감기며 한 번 더} 벱니다.'},
  {id:'voidSlash',tree:'lance',name:'궤도 검기',tier:'silver',vals:{turns:4,power:.75,length:420,width:70},description:'{text=검이 4바퀴를 돌 때마다} 다음 적중 때 앞쪽으로 검기가 뻗어 나가 {atk=75%} 피해를 줍니다.'},
  {id:'focusArc',tree:'lance',name:'집중된 궤도',tier:'silver',vals:{speed:.8,arcDeg:180,edgeDeg:15,damage:.3},description:'검이 {text=이동 방향 앞 180도}를 {spin=0.8배} 속도로 왕복합니다. {text=양쪽 끝 15도} 안에서 적을 맞히면 검 피해가 {sword=+30%} 늘어납니다.'},
  {id:'shortBlade',tree:'storm',name:'단검 변환',tier:'silver',vals:{length:.25,spin:.2},description:'검이 {len=-25%} 짧아지는 대신 {spin=20%} 빨리 돕니다.'},
  {id:'sharpTip',tree:'lance',name:'예리한 팁',tier:'silver',vals:{stunMs:300,intervalMs:3000},description:'{text=검 끝으로 적을 맞히면} {text=0.3초 동안 기절}시킵니다. 같은 적에게는 3초에 한 번 발동합니다.'},
  {id:'tipBlast',tree:'lance',name:'끝부분 폭발',tier:'silver',vals:{radius:150,power:.4},description:'{text=검 끝으로 적을 처치하면} {text=작은 충격파}가 터져 주변 적에게 {atk=40%} 피해를 줍니다.'},
  {id:'handleStrike',tree:'titan',name:'손잡이 타격',tier:'silver',vals:{damage:.1,push:2,portion:.3},description:'{text=검의 안쪽 30%}로 적을 맞히면 검 피해가 {sword=10%} 늘어나고 {text=2배 멀리 밀쳐냅니다}.'},
  {id:'adaptiveLength',tree:'titan',name:'적응형 길이',tier:'silver',vals:{length:.075,width:.25,idleRange:320,sideRange:120},description:'{text=가까운 적이 없으면} 검이 {len=+7.5%} 길어지고, {text=바로 옆에 적이 있으면} 검 폭이 25% 넓어집니다.'},
  {id:'mirrorSatellite',tree:'storm',name:'거울 위성',tier:'gold',vals:{delayMs:300,power:.2},description:'모든 검마다 {text=0.3초 늦게 따라 도는 잔상 검}이 생겨 같은 자리를 한 번 더 벱니다. 잔상 검은 각각 {atk=20%} 피해를 줍니다.'},
  {id:'guardSword',tree:'resolve',name:'고정형 수호검',tier:'gold',vals:{power:.3,intervalMs:1000,push:420},description:'{text=이동 방향 앞쪽에 고정된 방어 검} 1자루가 생겨 닿는 적을 막고 {atk=30%} 피해를 줍니다. 같은 적에게는 1초마다 피해를 줍니다.'},
  {id:'rearGuard',tree:'resolve',name:'후방 경계검',tier:'silver',vals:{power:.5,push:720,intervalMs:2000,length:170,width:60,behind:-.35},description:'{text=뒤에서 다가온 적이 몸에 닿으면} 등 뒤에서 짧은 검이 튀어나와 {atk=50%} 피해를 주고 밀쳐냅니다. 같은 적에게는 2초에 한 번 발동합니다.'},
  {id:'flexBlade',tree:'lance',name:'유연한 검신',tier:'prismatic',vals:{power:.35,radius:240},description:'검이 적을 맞히면 검이 휘어지며 {text=가까운 다른 적 1명에게도 그 피해의 35%}를 줍니다.'},
  {id:'endlessScabbard',tree:'storm',name:'무한 검집',tier:'gold',vals:{intervalMs:10000,durationMs:4000,power:1,confuseMs:1250,exhaustMs:1500},description:'10초마다 {text=황금 검 1자루가 4초 동안} 함께 돕니다. 황금 검에 맞은 적은 {text=1.5초 동안 탈진}하고, 움직이는 일반 적은 {text=1.25초 동안 혼란}에 걸려 엉뚱한 방향으로 움직입니다.'},
  {id:'bladeExtend',tree:'titan',name:'칼날 연장술',tier:'silver',vals:{length:.06,durationMs:3000,max:5},description:'{text=적을 처치할 때마다} 3초 동안 검이 {len=6%} 길어집니다. {text=최대 30%}까지 중첩됩니다.'},
  {id:'reversedSize',tree:'titan',name:'역전된 크기',tier:'silver',vals:{length:.5},description:'{text=체력이 낮을수록} 검이 길어집니다(최대 {len=50%}).'},
  {id:'boomerangSatellite',tree:'storm',name:'부메랑 위성',tier:'gold',needsAugment:['extraBlade','bladeStorm'],vals:{intervalMs:4000,power:.6,range:480,flightMs:1300},description:'{text=추가 검 1자루가 4초마다} 가장 가까운 적을 향해 {text=날아갔다 돌아옵니다}. 검에 닿은 적은 왕복 한 번에 {atk=60%} 피해를 한 번 받습니다.'},
  {id:'chainBlade',tree:'lance',name:'사슬 칼날',tier:'gold',vals:{durationMs:300,power:.15,width:40},description:'검이 적을 맞히고 지나가면 {text=0.3초 동안 적과 검이 선으로 이어집니다}. 선에 닿은 다른 적은 연결 1회당 {atk=15%} 피해를 한 번 받습니다.'},
  {id:'mercuryBlade',tree:'titan',name:'수은 검',tier:'silver',vals:{periodMs:4000,min:.5,max:2},description:'4초 주기로 검 길이가 {len=0.5~2배} 사이를 오갑니다.'},
  {id:'clockSaw',tree:'storm',name:'기계식 검',tier:'silver',vals:{intervalMs:2000,power:.3,radius:36,range:440,speed:640},description:'2초마다 {text=검 끝에서 작은 톱니바퀴}를 날려 {atk=30%} 피해를 줍니다.'},
  {id:'twinTip',tree:'lance',name:'쌍둥이 끝',tier:'gold',vals:{power:.58},description:'{text=검 끝으로 맞힌 적}에게 검 피해의 58%씩 {text=2번 피해를 줍니다}.'},
  {id:'fixedSatellite',tree:'resolve',name:'고정 위성',tier:'silver',needsAugment:['extraBlade','bladeStorm'],vals:{damage:.15,intervalMs:2000},description:'추가 검이 {text=내 주위 네 방향에 고정}되고 검 피해가 {sword=15%} 늘어납니다. 닿은 {text=일반 적의 돌진을 끊습니다}(적마다 2초).'},
  {id:'chaseSatellite',tree:'storm',name:'추적 위성',tier:'gold',needsAugment:['extraBlade','bladeStorm'],vals:{range:2,retargetMs:2000},description:'추가 검 1자루가 내 주위 대신 기본 {len=2배} 이내에서 {text=가장 가까운 적 주위를 돕니다}. 2초마다 대상을 다시 고릅니다.'},
  {id:'bladeHone',tree:'titan',name:'칼날 연마',tier:'silver',vals:{base:.05,perBoss:.05},description:'검이 {len=5%} 길어지며, {text=보스를 처치할 때마다 영구히} {len=5%} 더 길어집니다.'},
  {id:'maceTip',tree:'titan',name:'철퇴 변환',tier:'silver',vals:{damage:.075,push:2},description:'{text=검 끝으로 적을 맞히면} 검 피해가 {sword=7.5%} 늘어나고 {text=2배 멀리 밀쳐냅니다}.'},
  {id:'meteorBlade',tree:'lance',name:'유성 검',tier:'silver',needsMove:true,vals:{length:.25,tailMs:500},description:'{text=대시·돌진·돌격 중과 그 직후 0.5초} 동안 검이 {len=+25%} 길어집니다. 이동 스킬이 있어야 나옵니다.'},
  {id:'dualTip',tree:'lance',name:'이중 끝',tier:'gold',vals:{portion:.3},description:'칼끝 효과가 {text=검의 손잡이 쪽 끝 30%에서도 발동}합니다.'},
  {id:'resonanceSatellite',tree:'storm',name:'공명 위성',tier:'prismatic',needsAugment:['extraBlade','bladeStorm'],vals:{allChance:.1,windowMs:3000,critDamage:.15},description:'치명타 확률이 {crit=10%} 높아집니다. 검 하나가 {crit}를 내면 3초 안에 적중하는 {text=나머지 각 검의 첫 공격이 확정} {crit}로 들어갑니다. 검의 치명타 피해가 {critDmg=15%} 늘어납니다.'},
  {id:'splitFragments',tree:'storm',name:'분열하는 검',tier:'gold',vals:{durationMs:2000,power:.2,max:3,scale:.5},description:'적을 처치하면 그 자리에 {text=작은 파편 검 1자루}가 생겨 2초 동안 돌며 {atk=20%} 피해를 줍니다. 파편 검은 {text=최대 3자루}까지 유지됩니다.'},
  {id:'bladeRing',tree:'storm',name:'전방위 칼날',tier:'gold',vals:{intervalMs:8000,zone:{shape:'circle',at:'self',follow:true,r:190,ring:70,ticks:5,every:200,power:.25,tag:'bladeRing'}},description:'8초마다 1초 동안 내 주위를 감싸는 {text=빛의 칼날 고리}가 생겨 닿은 적에게 {text=0.2초마다} {atk=25%} 피해를 줍니다.'},
  {id:'giantSatellite',tree:'titan',name:'거대 위성',tier:'prismatic',needsAugment:['extraBlade','bladeStorm'],vals:{length:1.5,damage:1.5},description:'{text=추가 검이 최대 1자루로 줄어드는} 대신 모든 검이 {len=1.5배} 길어지고 {sword=1.5배} 피해를 줍니다.'},
  {id:'firstMeet',tree:'lance',name:'첫 만남',tier:'silver',vals:{damage:.3},description:'{text=처음 공격하는 적에게 주는 첫 피해}가 {damage=30%} 늘어납니다.'},
  {id:'revengeBlade',tree:'resolve',name:'복수의 칼날',tier:'silver',vals:{damage:.15,durationMs:5000},description:'{text=나를 공격한 적에게 5초 동안} 주는 피해가 {damage=15%} 늘어납니다.'},
  {id:'overCrit',tree:'lance',name:'과잉 치명',tier:'gold',vals:{chance:.15,damage:.5},description:'검 치명타 확률이 {swordCrit=15%} 높아집니다. {crit} {text=확률이 100%를 넘으면} {text=초과한 1%마다} 치명타 피해가 {critDmg=1%} 늘어납니다.'},
  {id:'critStreak',tree:'storm',name:'연속 치명',tier:'silver',vals:{allChance:.1,hits:2,windowMs:1000,durationMs:2000,damage:.1},description:'치명타 확률이 {crit=10%} 높아집니다. {text=1초 안에} {crit}가 {text=2번 적중}하면 2초 동안 주는 피해가 {damage=10%} 늘어납니다.'},
  {id:'steadyDeal',tree:'titan',name:'안정적 딜',tier:'prismatic',vals:{damage:1.25},description:'{crit}가 {text=터지지 않는 대신} 주는 모든 피해가 {damage=1.25배}로 늘어납니다.'},
  {id:'gamblerSword',tree:'storm',name:'도박사의 검',tier:'prismatic',vals:{min:.5,max:2},description:'{text=검이 적중할 때마다} 검 피해가 {sword=0.5~2배} 사이에서 {text=무작위로 정해집니다}.'},
  {id:'comboMaster',tree:'storm',name:'콤보 마스터',tier:'gold',vals:{windowMs:3000,radius:170,power:1.1,intervalMs:2000},description:'같은 적을 3초 안에 {text=검·스킬·주문으로 모두 맞히면} 주변에 {atk=110%} 피해를 줍니다(2초마다).'},
  {id:'exposeWeakness',tree:'lance',name:'약점 노출',tier:'silver',vals:{durationMs:3000,damage:.075},description:'{text=적에게 처음 피해를 주면} 3초 동안 그 적이 받는 피해가 {def=7.5%} 늘어납니다.'},
  {id:'chargeBreaker',tree:'resolve',name:'돌진 파괴자',tier:'silver',vals:{damage:.3,intervalMs:3000},description:'돌진 중인 적을 검으로 맞히면 돌진을 끊고 그 적중의 피해가 {sword=+30%} 늘어납니다. 같은 적에게는 3초에 한 번 발동합니다.'},
  {id:'critChainBlast',tree:'storm',name:'연쇄 치명 폭발',tier:'gold',vals:{allChance:.15,power:.2,max:5,radius:110,gapMs:150},description:'치명타 확률이 {crit=15%} 높아집니다. {crit}로 적을 처치하면 그 적에게 맞힌 {crit} {text=횟수만큼 작은 폭발이 연달아} 터져 {atk=20%} 피해를 줍니다. {text=최대 5번}까지 터집니다.'},
  {id:'quantumStrike',tree:'lance',name:'양자 타격',tier:'transcendent',vals:{power:.63},description:'검 적중 1회가 검 피해의 63%씩 {text=두 번으로 나뉘어 들어가고}, 적중 효과도 각각 발동합니다.'},
  {id:'deadlyReflect',tree:'resolve',name:'치명적 반사',tier:'silver',needsAugment:['parry','mirrorGuard','parryShotReflect','headwindReflect','reflexSplit','magnetMan','shotBetrayal','shotTreason','dimShield'],orKit:['blink'],vals:{allChance:.1},description:'치명타 확률이 {crit=+10%} 높아집니다. 내가 {text=되돌려 보낸 적 투사체는 확정} {crit}가 터집니다.'},
  {id:'anchorBlast',tree:'resolve',name:'생명의 닻 폭발',tier:'gold',needsAugment:'lifeAnchor',vals:{power:1.5,radius:200},description:'\'생명의 닻\'으로 살아날 때 원래 자리와 닻 자리에서 폭발이 일어나 각각 {atk=150%} 피해를 줍니다.'},
  {id:'oathReturn',tree:'resolve',name:'불굴의 반격',tier:'gold',needsAugment:'oath',vals:{share:.5,cap:5,radius:260},description:'\'불굴의 맹세\'가 끝나면 맹세로 막아 낸 피해의 50%를 주변 적에게 돌려줍니다(최대 {atk=500%}).'},
  {id:'soulFlame',tree:'storm',name:'영혼의 불꽃',tier:'gold',vals:{power:.45,range:700,burn:.2,burnMs:3000},description:'적을 처치하면 {text=불꽃이 가장 가까운 적에게 날아가} {atk=45%} 피해를 주고 3초 동안 매초 {atk=20%} 화상 피해를 줍니다. 불꽃으로 처치한 적에게서는 발동하지 않습니다.'},
  {id:'killChain',tree:'titan',name:'처치 연쇄 반응',tier:'prismatic',vals:{kills:3,windowMs:1000,radius:340,power:1.5,intervalMs:1500},description:'{text=1초 안에 적 3명을 처치}하면 주변에 {text=충격파가 터져} {atk=150%} 피해를 줍니다. 1.5초마다 발동하며, 충격파로 처치한 적은 세지 않습니다.'},
  {id:'battleHunger',tree:'titan',name:'전투의 굶주림',tier:'silver',vals:{idleMs:3000,damage:.25},description:'{text=3초 동안 적을 처치하지 못하면} {text=다음 적중 1회}의 피해가 {damage=25%} 늘어납니다. 강화 적중을 쓰면 다음 발동까지 3초를 다시 셉니다.'},
  {id:'elitePredator',tree:'resolve',name:'정예 포식자',tier:'gold',vals:{heal:.075},description:'{text=정예를 처치하면} {hp=7.5%}를 회복하고 모든 스킬의 남은 {cd}이 {text=초기화됩니다}.'},
  {id:'bossLoot',tree:'resolve',name:'보스 전리품',tier:'gold',vals:{stage1:.75,stage2:.5,stage3:.25,heal:.05,crystals:3,xp:20},description:'보스의 {text=체력이 75%, 50%, 25%에 도달하거나 처치하면} 회복 구슬 1개와 경험치 결정 3개가 떨어집니다. 회복 구슬은 {hp=5%}를 회복합니다.'},
  {id:'isolation',tree:'lance',name:'고립 유도',tier:'silver',vals:{damage:.05,max:.3,solo:.3},description:'{text=보스의 소환물이나 부속을 처치할 때마다} 그 보스에게 주는 피해가 {text=영구히} {damage=5%} 늘어납니다(최대 30%). {text=소환하지 않는 보스}에게는 주는 피해가 {damage=30%} 늘어납니다.'},
  {id:'corpseFrost',tree:'storm',name:'시체 빙결',tier:'silver',vals:{durationMs:2000,slow:.6,radius:90,intervalMs:250,slowMs:600},description:'{text=적을 처치할 때마다} 그 자리에 2초 동안 {text=얼음 장판}이 생깁니다. 장판을 밟은 적은 {slow=40%} 느려집니다.'},
  {id:'preyMark',tree:'lance',name:'사냥감 표식',tier:'gold',vals:{intervalMs:10000,range:700,xp:2,heal:.025},description:'10초마다 주변 적 1명에게 표식이 찍힙니다. {text=표식이 찍힌 적을 처치하면} {text=경험치를 2배}로 얻고 {hp=2.5%}를 회복합니다.'},
  {id:'chainCollision',tree:'storm',name:'충돌 연쇄',tier:'gold',vals:{stunMs:500,intervalMs:1500,minSpeed:60},description:'적을 밀쳐내 {text=다른 적과 부딪히게 하면} {text=두 적 모두 0.5초 동안 기절}합니다. 같은 적에게는 1.5초에 한 번 발동합니다.'},
  {id:'wallBang',tree:'titan',name:'벽 꿍',tier:'silver',vals:{power:.4,minSpeed:60},description:'한 번의 밀치기로 적이 맵 경계나 검벽에 처음 부딪히면 {atk=40%} 피해를 추가로 입습니다.'},
  {id:'recycleShot',tree:'lance',name:'재활용 탄환',tier:'gold',vals:{count:3,spread:.5,power:.4,speed:620,flightMs:900,radius:9},description:'{text=투사체를 쏘는 적을 처치하면} 그 적이 쏘려던 방향으로 {text=투사체 3발}을 부채꼴로 쏩니다. 투사체마다 {atk=40%} 피해를 줍니다.'},
  {id:'emberSpread',tree:'storm',name:'불씨 전이',tier:'gold',vals:{power:.35,durationMs:3000},description:'{text=불타는 적과 부딪힌 적에게 화상이 옮습니다}. 3초간 매초 원래 화상의 35%만큼 피해를 주며, 다시 번지지 않습니다.'},
  {id:'sweepAll',tree:'storm',name:'일망타진',tier:'silver',vals:{targets:5,cooldownCut:.1},description:'스킬 한 번으로 서로 다른 적 5명 이상을 맞히면 그 스킬의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'endlessHunt',tree:'storm',name:'끝없는 사냥',tier:'gold',vals:{extendMs:200,maxMs:1500},description:'{text=적을 처치할 때마다} 지속 중인 스킬 효과의 {text=남은 시간이 0.2초} 늘어납니다. 스킬을 한 번 쓸 때마다 최대 1.5초까지 늘어납니다.'},
  {id:'endlessCombo',tree:'storm',name:'무한 콤보',tier:'gold',vals:{hits:30,gapMs:2000,power:2,length:460,width:70,rays:8},description:'검의 적중 사이 간격이 {text=2초를 넘지 않은 채 30번 적중}하면 사방으로 검기 파동을 쏴 {atk=200%} 피해를 줍니다.'},
  {id:'segmentCut',tree:'lance',name:'꼬리 자르기',tier:'silver',vals:{damage:.1},description:'지네처럼 마디로 이어진 적에게 주는 피해가 {damage=+10%} 늘어납니다.'},
  {id:'cloneSight',tree:'lance',name:'분신 간파',tier:'silver',vals:{power:.25},description:'분신을 만드는 적의 본체를 맞히면 그 분신들도 피해의 25%를 입습니다.'},
  {id:'chargeSnipe',tree:'lance',name:'돌진 저격',tier:'silver',vals:{damage:.3},description:'돌진을 준비 중인 적을 맞히면 그 적중의 피해가 {damage=+30%} 늘어납니다.'},
  {id:'hazardReversal',tree:'resolve',name:'장판 역전',tier:'silver',vals:{damage:.1},description:'적이 깐 장판 위에 서 있는 동안 주는 피해가 {damage=+10%} 늘어납니다. 장판의 피해는 그대로 받습니다.'},
  {id:'healSiphon',tree:'resolve',name:'치유 방해',tier:'silver',vals:{share:.5,intervalMs:2000,cap:.08,range:900},description:'치유형 적이 아군을 회복시키면 그 회복량의 50%만큼 {hp} 회복. 2초에 최대 {hp=8%}까지 회복합니다.'},
  {id:'stackBlast',tree:'storm',name:'중첩 폭발',tier:'gold',vals:{kinds:2,tickMs:500},description:'{text=서로 다른 상태 이상이 2종류 이상} 걸린 적은 화상과 출혈 같은 {text=지속 피해를 0.5초마다} 받습니다.'},
  {id:'grudge',tree:'resolve',name:'원한',tier:'gold',vals:{hpBelow:.2,durationMs:8000,damage:.3,recentMs:2000},description:'공격을 받아 {hp} {text=20% 이하로 떨어지면} 8초 동안 {text=나를 공격한 적}에게 주는 피해가 {damage=+30%} 늘어납니다.'},
  {id:'sustainedFire',tree:'lance',name:'지속 화력',tier:'silver',vals:{stepMs:1000,damage:.04,max:.32,resetMs:3500},description:'{text=보스를 계속 맞히면} 주는 피해가 매초 {damage=4%} 늘어납니다(최대 32%). {text=3.5초간 보스를 못 맞히면 초기화}됩니다.'},
  {id:'summonBoost',tree:'storm',name:'소환물 강화',tier:'silver',vals:{power:.075},description:'검 포탑이나 분신이 적을 처치하면 내 처치 효과의 피해와 회복량이 +7.5% 증가합니다.'},
  {id:'chainKnock',tree:'titan',name:'연쇄 넉백',tier:'prismatic',vals:{power:.8,maxChain:4,minSpeed:60,carry:.8},description:'{text=밀려난 적과 부딪힌 적도 같은 방향으로 밀리며} {atk=80%} 피해를 입습니다. 한 번의 연쇄는 {text=최대 4번} 이어지며 적마다 한 번만 맞습니다.'},
  {id:'collapse',tree:'storm',name:'중심 붕괴',tier:'prismatic',vals:{targets:3,windowMs:500,delayMs:1000,power:1,intervalMs:3000,minSpeed:60},description:'{text=적을 3명 이상 한꺼번에 밀쳐내면} 1초 뒤 그 적들이 {text=가운데로 모였다가 터져} 각자 {atk=100%} 피해를 입습니다. 3초에 한 번 발동합니다.'},
  {id:'counterWindow',tree:'lance',name:'역습의 기회',tier:'silver',vals:{durationMs:3000,damage:1},description:'{text=보스가 큰 기술을 끝낸 직후 3초} 동안 보스에게 주는 피해가 {damage=100%} 늘어납니다.'},
  {id:'overhealShield',tree:'resolve',name:'초과 회복 저장',tier:'gold',vals:{share:.4,cap:.15,durationMs:8000},description:'{text=체력이 가득 찬 상태에서 회복하면} {text=회복량의 40%를 8초간 보호막}으로 얻습니다(최대 {shield=15%}).'},
  {id:'shieldRetort',tree:'resolve',name:'깨진 보호막 반격',tier:'gold',vals:{share:.6,cap:3,radius:260},description:'{shield}이 {text=깨지거나 사라지면} {text=막아 낸 피해의 60%}를 주변 적에게 충격파로 돌려줍니다(최대 {atk=300%}).'},
  {id:'damageSpread',tree:'resolve',name:'피해 분산',tier:'gold',vals:{hpShare:.2,parts:3,gapMs:1000},description:'한 번에 받은 피해 중 최대 {hp=20%}를 {text=넘는 부분은 1초 간격으로 3번에 나뉘어} 들어옵니다.'},
  {id:'bloodShield',tree:'resolve',name:'피의 방패',tier:'silver',vals:{hpBelow:.5,shield:.075,shieldMs:4000,intervalMs:18000},description:'{hp} {text=50% 이하로 떨어지면} 4초 동안 {shield=7.5%}를 얻습니다(18초마다).'},
  {id:'guardianAura',tree:'resolve',name:'수호의 기운',tier:'gold',vals:{intervalMs:15000},description:'15초마다 {text=적의 공격 1회를 완전히 막는} 방어막을 얻습니다. 방어막은 1개까지 유지됩니다.'},
  {id:'lifeLink',tree:'resolve',name:'생명 공유',tier:'gold',vals:{share:.2},description:'검 포탑이나 인형이 있는 동안 가장 가까운 소환물 1개가 내가 {def}의 20%를 대신 받습니다.'},
  {id:'quickAid',tree:'resolve',name:'신속 응급처치',tier:'gold',vals:{windowMs:2000,heal:.2},description:'{text=피해를 받은 뒤 2초 안에 처음으로 적을 처치하면} {text=방금 받은 피해의 20%}만큼 {hp}을 회복합니다.'},
  {id:'healReflect',tree:'resolve',name:'회복 반사',tier:'prismatic',vals:{power:1.5,radius:260},description:'{hp}을 회복하면 주변 적에게 {text=회복량의 150% 피해}를 줍니다.'},
  {id:'nearMiss',tree:'storm',name:'전투 회피',tier:'silver',vals:{speed:1.3,durationMs:1000,intervalMs:2000,graze:25},description:'적의 투사체가 피해를 주지 않고 {text=내 몸 가까이를 스쳐 지나가면} 1초 동안 {speed=1.3배} 빨라집니다. 2초에 한 번 발동합니다.'},
  {id:'collisionRebound',tree:'titan',name:'충돌 반발',tier:'silver',vals:{cut:.3,push:2},description:'적과 몸이 부딪히면 충돌 피해를 {guard=30%} 방어하고 {text=적을 평소보다 2배 멀리} 밀쳐냅니다.'},
  {id:'preemptiveBump',tree:'titan',name:'선제 충돌',tier:'gold',vals:{cut:.5,stunMs:500,intervalMs:2000},description:'{text=적보다 빠르게 움직이다 부딪히면} 충돌 피해를 {guard=50%} 방어하고 그 적은 {text=0.5초 동안 기절}합니다(적마다 {cd} 2초).'},
  {id:'ghostStep',tree:'storm',name:'유령 발걸음',tier:'silver',vals:{intervalMs:10000,durationMs:1500},description:'10초마다 1.5초 동안 {text=적과 몸이 부딪히지 않고 통과}합니다.'},
  {id:'anchorWeight',tree:'titan',name:'무게추',tier:'silver',vals:{push:1.5},description:'적과 {text=몸이 부딪혀도 밀리지 않습니다}. 부딪힌 적이 {text=내 몸집보다 작으면} 옆으로 밀려납니다.'},
  {id:'sharpTurn',tree:'storm',name:'급선회',tier:'silver',vals:{speed:1.5,durationMs:400,intervalMs:2000,turnMs:120},description:'{text=이동 방향을 반대로 꺾으면} 0.4초 동안 {speed=1.5배} 빨라집니다. 2초에 한 번 발동합니다.'},
  {id:'miniShield',tree:'resolve',name:'미니 방패',tier:'silver',vals:{count:2,regenMs:5000,orbit:14,radius:13,turnSpeed:3},description:'내 몸 주위를 도는 아주 작은 {text=방패 2개가 적의 투사체를 1개씩 막습니다}. 막은 방패는 5초 뒤 다시 생깁니다.'},
  {id:'shotBurst',tree:'storm',name:'투사체 폭발',tier:'silver',vals:{power:.3,radius:110,intervalMs:400},description:'{text=적 투사체를 지우거나 반사하면} 그 자리에서 폭발해 주변 적에게 {atk=30%} 피해를 줍니다. 같은 적에게는 0.4초에 한 번만 피해를 줍니다.'},
  {id:'slowReverse',tree:'lance',name:'둔화 역전',tier:'silver',vals:{windowMs:4000,hits:3,slowMs:1200},description:'둔화에 걸리면 4초 동안 다음 검 적중 3번에 같은 세기의 둔화를 담습니다. 이 둔화는 1.2초 동안 유지됩니다.'},
  {id:'centrifugal',tree:'storm',name:'원심 이동',tier:'silver',vals:{minDeg:60,maxDeg:120,speed:.15},description:'검이 닿는 거리의 가장 가까운 적을 {text=옆으로 맴돌면(60~120도)} {speed=+15%} 빨라집니다.'},
  {id:'lastCharge',tree:'lance',name:'첫 발 강화',tier:'silver',requires:['crossScar','needleRain'],vals:{damage:.25},description:'충전형 스킬의 마지막 충전을 쓸 때 피해가 {damage=+25%} 늘어납니다.'},
  {id:'skillAmp',tree:'storm',name:'마력 증폭',tier:'silver',vals:{skills:2,damage:.15},description:'{text=서로 다른 스킬을 2개} 쓸 때마다 {text=두 번째 스킬의 피해}가 {damage=15%} 늘어납니다.'},
  {id:'skillEcho',tree:'storm',name:'스킬 반향',tier:'gold',vals:{chance:.15,delayMs:1000,scale:.6},description:'스킬이 끝날 때 {text=15% 확률로 1초 뒤 같은 스킬이 메아리}로 한 번 더 발동합니다. 메아리의 피해와 지속시간에 0.6배가 적용됩니다.'},
  {id:'singleFocus',tree:'skill',name:'단일 스킬 집중',tier:'prismatic',vals:{damage:1.3,cooldownCut:.13},description:'보유한 스킬 중 {text=무작위로 하나를 잃는 대신}, 남은 스킬의 피해가 {damage=1.3배}로 늘어납니다.\n{cd=-13%}'},
  {id:'energyRelease',tree:'storm',name:'에너지 방출',tier:'prismatic',vals:{casts:4,rays:8,power:.6,length:520,width:64},description:'{text=스킬을 4번 쓸 때마다} {text=사방으로 검기 8개}를 발사해 각각 {atk=60%} 피해를 줍니다. 같은 적은 한 번의 방출에서 검기에 한 번만 맞습니다.'},
  {id:'savedMana',tree:'lance',name:'저축된 마나',tier:'silver',vals:{cycleMs:18000,lockMs:6000,buffMs:12000,damage:1.3},description:'18초마다 {text=6초 동안 스킬이 잠기는 대신}, {text=이후 12초 동안} 모든 피해가 {damage=1.3배}로 늘어납니다.'},
  {id:'oathReflect',tree:'resolve',name:'불굴의 맹세 반사',tier:'gold',needsAugment:'oath',vals:{share:1,range:260},description:'\'불굴의 맹세\'가 지속되는 동안 {def}의 100%를 공격한 적에게 되돌려 줍니다.'},
  {id:'levelShock',tree:'titan',name:'레벨업 충격파',tier:'silver',vals:{durationMs:3000,radius:130,push:700,stunMs:500,tickMs:100},description:'{text=레벨이 오르면} 그 자리에 {text=3초 동안 빛 기둥}이 생깁니다. 빛 기둥에 처음 들어가는 적마다 밀쳐내고 0.5초 동안 기절시킵니다.'},
  {id:'levelReset',tree:'storm',name:'레벨업 쿨초기화',tier:'gold',vals:{},description:'{text=레벨이 오를 때마다} 모든 스킬의 남은 {cd}이 {text=초기화됩니다}.'},
  {id:'frostShatter',tree:'storm',name:'빙결 쇄빙',tier:'silver',vals:{allChance:.1,power:.6,radius:160},description:'치명타 확률이 {crit=10%} 높아집니다. 얼어붙은 적에게 {crit}가 적중하면 얼음이 부서지며 주변 적에게 {atk=60%} 피해를 줍니다. 같은 적에게 빙결마다 한 번 발동합니다.'},
  {id:'chaosAmp',tree:'storm',name:'혼돈의 증폭',tier:'prismatic',vals:{per:.15,max:.45},description:'적에게 걸린 {text=상태 이상 종류 하나당} 그 적이 받는 피해가 {def=15%} 늘어납니다(최대 45%).'},
  {id:'dice',tree:'skill',name:'주사위',tier:'gold',vals:{extra:1},description:'증강 선택마다 {text=각 카드를 한 번씩 더} 다시 뽑을 수 있습니다.'},
  {id:'fateScale',tree:'skill',name:'운명의 저울',tier:'silver',vals:{uses:1},description:'{text=다음 일반 증강 선택 1회}에서 {text=골드 이상의 등급만} 나옵니다.'},
  {id:'timeStop',tree:'storm',name:'시간 정지',tier:'prismatic',vals:{intervalMs:25000,durationMs:2000,radiusScale:2},description:'25초마다 2초 동안 기본 검 길이의 2배 안에 있는 {text=적과 적 투사체가 멈춥니다}.'},
  {id:'gravityFlip',tree:'titan',name:'중력 반전',tier:'prismatic',vals:{intervalMs:10000,radius:380,delayMs:500,power:1.3,push:900,pull:900,invulnerableMs:1250},description:'10초마다 {text=1.25초 동안 무적}이 되고 주변 적을 {text=한 점으로 모았다가 0.5초 뒤 바깥으로 날려 보내며} {atk=130%} 피해를 줍니다.'},
  {id:'luckySeven',tree:'storm',name:'행운의 숫자 7',tier:'silver',vals:{hits:7,damage:1.5,kills:77,heal:.1},description:'{text=7번째 검 적중마다} {sword=1.5배} 피해를 주고, {text=적을 77명 처치할 때마다} {hp=10%}를 회복합니다.'},
  {id:'mirrorWorld',tree:'storm',name:'거울 세계',tier:'gold',vals:{intervalMs:15000,durationMs:5000,power:.35,offset:110},description:'15초마다 5초 동안 나를 따라 싸우는 분신이 나타나 {text=내 스킬을 35% 위력으로 따라 합니다}.'},
  {id:'disarm',tree:'skill',name:'무장 해제',tier:'prismatic',vals:{length:1.25,spin:1.25,damage:1.4},description:'{text=무작위 스킬 1개가 잠기는 대신} 검이 {len=1.25배} 길어지고 {spin=1.25배} 빨리 돌며, 모든 피해가 {damage=1.4배}로 늘어납니다.'},
  {id:'goldenAge',tree:'resolve',name:'황금의 시대',tier:'transcendent',vals:{chance:.04,damage:.01,max:30},description:'일반 적을 처치한 자리에 4% 확률로 {text=황금 개체가 나타납니다}. 황금 개체를 처치할 때마다 주는 피해가 {text=영구히} {damage=1%} 늘어납니다(최대 30%).'},
  {id:'anomalyDevour',tree:'resolve',name:'변칙 포식',tier:'transcendent',vals:{swift:.1,frenzy:.1,shadowEvery:8000,shadowMs:1000,riftEvery:10000,shield:.08,golden:.2,giant:.15},description:'{text=변칙 개체를 처치}하면 종류마다 효과를 {text=영구히} 얻습니다.\n{detail=이동·능력치|질풍은 이동 속도 +10%, 광란은 스킬·주문 대기시간 10% 감소, 방패는 받는 피해 8% 감소, 황금은 경험치 +20%, 거대는 최대 체력 +15%를 얻습니다.} · {detail=검·처치 효과|화염은 {text=검에 화상}, 냉기는 둔화를 더합니다. 역병은 처치 시 {text=독 구름}을 남기고 분열은 {text=검 1자루}를 더합니다.} · {detail=무적·돌진|그림자는 8초마다 {text=1초 동안 무적}이 됩니다. 균열은 10초마다 바라보는 방향으로 {text=자동 돌진}합니다.}'},
  {id:'anomalyTamer',tree:'resolve',name:'변칙 길들이기',tier:'transcendent',vals:{durationMs:15000,max:3,hpScale:.5,attackEvery:650,attackPower:1,followRange:500,tauntRange:135},description:'{text=변칙 개체를 처치}하면 원래 최대 체력의 50%를 지닌 아군으로 되살아나 15초 동안 적과 싸웁니다(최대 3마리). 아군의 변칙 효과가 적에게 적용됩니다.'},
  {id:'wizard',tree:'skill',name:'마법사 전직',tier:'transcendent',vals:{length:.5,cooldownCut:.2,damage:1.35},description:'검이 {len=0.5배}로 짧아지는 대신 {text=모든 스킬과 주문의} 재사용 대기시간이 {cd=20%} 감소하고 스킬 피해가 {damage=1.35배}로 늘어납니다.'},
  {id:'bombMania',tree:'storm',name:'폭탄광',tier:'prismatic',vals:{intervalMs:5000,delayMs:1500,power:1.75,radius:150},description:'5초마다 {text=내 자리에 폭탄을 설치하고}, 폭탄은 1.5초 뒤 터져 주변에 {atk=175%} 피해를 줍니다.'},
  {id:'waveShot',tree:'lance',name:'파동 발사',tier:'prismatic',vals:{intervalMs:8000,power:2,length:2400,width:80,speed:3000},description:'8초마다 이동 방향으로 {text=앞으로 나아가는 검기를 쏴} 닿은 적마다 {atk=200%} 피해를 한 번 줍니다.'},
  {id:'meteorFall',tree:'storm',name:'유성 낙하',tier:'prismatic',vals:{intervalMs:6000,power:2,radius:130,delayMs:800,range:900,cluster:260,burn:.3,burnMs:3000},description:'6초마다 {text=적이 가장 많이 모인 곳에 유성이 떨어져} {atk=200%} 피해를 주고 3초 동안 매초 {atk=30%} 화상 피해를 줍니다.'},
  {id:'tauntFlag',tree:'resolve',name:'도발의 깃발',tier:'gold',vals:{intervalMs:15000,durationMs:5000,radius:420,power:.15,cap:1.5,blastRadius:220,reach:200},description:'15초마다 깃발을 꽂아 5초간 {text=주변 적을 유인합니다}. 깃발이 사라지면 {text=모인 적 하나당} {atk=15%} 피해를 주는 폭발을 일으킵니다(최대 {atk=150%}).'},
  {id:'duelArena',tree:'resolve',name:'결투의 장',tier:'gold',vals:{radiusScale:2,damageCut:.1,sightRange:760},description:'{text=보스·정예와 처음 만나면} 기본 검 길이의 2배 범위에 결계가 생깁니다. 적이 살아 있는 동안 결계 안에서 피해를 {guard=10%} 방어합니다.'},
  {id:'mirrorShard',tree:'resolve',name:'거울 파편',tier:'gold',vals:{count:6,power:.2,intervalMs:1000,length:300,width:36},description:'피해를 받을 때마다 {text=사방으로 거울 파편 6개가 튀어} {atk=20%} 피해를 줍니다(1초에 한 번).'},
  {id:'shockAbsorb',tree:'resolve',name:'충격 흡수기',tier:'gold',vals:{share:.5,cap:3},description:'{text=받은 피해의 절반}을 모읍니다(최대 {atk=300%}). {text=다음 공격 스킬}로 맞힌 적마다 모은 피해를 더 줍니다.'},
  {id:'portal',tree:'storm',name:'차원문',tier:'prismatic',vals:{intervalMs:20000,durationMs:8000,gap:240,radius:70,power:1,useMs:2000,blastRadius:170},description:'{text=20초마다} 근처에 {text=차원문 한 쌍이 8초간 열립니다}. 한쪽에 들어가면 {text=반대쪽으로 이동}해 양쪽 주변 적에게 {atk=100%} 피해를 줍니다(쿨타임 2초)'},
  {id:'skillCopy',tree:'skill',name:'스킬 복사',tier:'prismatic',vals:{power:.35},description:'주문을 쓸 때 {text=직전에 나간 스킬이 35% 위력으로 함께 발동합니다}.'},
  {id:'perfectTiming',tree:'skill',name:'완벽한 타이밍',tier:'gold',vals:{windowMs:500,damage:.2,earlyMs:150},description:'스킬이 준비된 직후 0.5초 안에 쓰면 그 스킬의 피해가 {damage=+20%} 늘어납니다.'},
  {id:'bladeFall',tree:'storm',name:'칼날 비',tier:'transcendent',vals:{intervalMs:1000,power:1,range:700,radius:60,delayMs:250,durationMs:3000,slow:.6},description:'1초마다 {text=가까운 적에게 작은 검이 꽂혀} {atk=100%} 피해를 주고 3초 동안 {slow=40%} 느리게 합니다.'},
  {id:'soulBond',tree:'storm',name:'영혼 결속',tier:'prismatic',vals:{intervalMs:2000,range:700,share:.5},description:'2초마다 가장 가까운 적 1명과 영혼이 이어집니다. 그동안 {text=다른 적에게 주는 피해의 50%가 연결된 적에게도 들어갑니다}.'},
  {id:'allSwords',tree:'storm',name:'모두가 나의 검',tier:'transcendent',vals:{durationMs:4000,power:.2,max:10,scale:.5,orbit:150},description:'적을 처치하면 그 적이 4초 동안 {text=작은 검이 되어 내 주위를 돌며} {atk=20%} 피해를 줍니다. 작은 검은 최대 10자루까지 돕니다.'},
  {id:'lootArsenal',tree:'storm',name:'전리품 무기고',tier:'transcendent',vals:{power:1},description:'{text=정예를 처치하면} 반드시 전리품 무기를 떨어뜨립니다. 주운 무기는 {text=25초 동안 내 주위를 돌며} {atk=80%} 피해를 줍니다(평소 40%).'},
  {id:'screenSword',tree:'titan',name:'화면 끝까지 검',tier:'transcendent',vals:{length:3,spin:.5,damage:.75},description:'검이 {len=3배} 길어지는 대신 회전이 {spin=0.5배}로 느려지고 모든 피해가 {damage=0.75배}로 줄어듭니다.'},
  {id:'fanBlade',tree:'storm',name:'선풍기',tier:'transcendent',vals:{spin:2.5,length:.8},description:'검이 {spin=2.5배} 빨리 도는 대신 {len=0.8배}로 짧아집니다.'},
  {id:'bodyBlade',tree:'resolve',name:'내가 곧 검이다',tier:'transcendent',vals:{power:.55,intervalMs:300,movement:.1},description:'검이 몸의 칼날로 바뀝니다. {text=충돌 피해를 막고 부딪힌 적에게} 0.3초마다 {atk=55%} 피해를 줍니다. {speed=+10%} 빨라집니다.'},
  {id:'splitClones',tree:'storm',name:'무한 분열 검',tier:'transcendent',vals:{durationMs:1000,power:.15,max:12,scale:.6},description:'검으로 적을 맞히면 {text=그 자리에 1초간} {atk=15%} 피해를 주는 복제 검을 남깁니다(최대 12자루). {text=복제 검은 복제되지 않습니다}.'},
  {id:'reverseTwin',tree:'storm',name:'역방향 쌍둥이',tier:'transcendent',vals:{count:3,power:.25,crossPower:.5,crossWindowMs:600,crossIntervalMs:600},description:'같은 크기의 검 3자루가 {text=반대로 돌며} 각각 {atk=25%} 피해를 줍니다. 반대로 도는 검과 기존 검이 {text=0.6초 안에 같은 적을 맞히면} {atk=50%} 추가 피해를 줍니다(적마다 0.6초).'},
  {id:'rubberBlade',tree:'storm',name:'고무줄 검',tier:'transcendent',vals:{orbit:3,damage:1.5,fullSpeed:420},description:'{text=빠르게 움직일수록 검이 원심력으로 몸에서 멀어져} 궤도가 최대 3배까지 넓어지고, 멀어진 만큼 검 피해가 최대 {sword=1.5배}까지 늘어납니다.'},
  {id:'gravityGod',tree:'titan',name:'중력 검신',tier:'prismatic',vals:{pullMs:500,spin:.8,range:760,pull:520},description:'검이 한 바퀴 돌 때마다 화면 안의 일반 적과 경험치 결정을 0.5초 동안 검 궤도 쪽으로 끌어당깁니다. 대신 검이 {spin=-20%} 느리게 돕니다.'},
  {id:'bladeWalk',tree:'lance',name:'검의 산책',tier:'prismatic',vals:{intervalMs:12000,durationMs:5000,damage:1.5,range:620,cluster:170},description:'12초마다 검이 몸을 떠나 5초 동안 {text=적이 가장 많은 곳에서} {sword=1.5배} 피해로 베고 돌아옵니다.'},
  {id:'bladeShards',tree:'storm',name:'칼날의 비',tier:'transcendent',vals:{intervalMs:200,power:.1,range:280,speed:640,radius:18},description:'{text=검이 도는 동안 0.2초마다 네 방향으로 검 파편을 흩뿌려} {atk=10%} 피해를 줍니다. 같은 적은 한 번에 파편 하나의 피해만 받습니다.'},
  {id:'planetSystem',tree:'storm',name:'공전 행성계',tier:'transcendent',vals:{planets:3,moons:2,planetPower:.2,moonPower:.075,planetScale:.42,moonScale:.26,planetOrbit:.62,moonOrbit:.3},description:'몸 주위에 작은 검 3자루가 돌고, {text=각 검 주위에 더 작은 검 2자루가 돕니다}. 각각 {atk=20%}, {atk=7.5%} 피해를 줍니다.'},
  {id:'eraserSword',tree:'lance',name:'지우개 검',tier:'transcendent',vals:{intervalMs:250,durationMs:1000,damage:.15,max:3,reach:1.5},description:'검 길이의 1.5배 범위 안에 있는 {text=적 투사체·장판·말뚝·알을 0.25초마다 하나씩 지웁니다}. {text=지울 때마다} 1초간 검 피해가 {sword=15%} 늘어납니다(최대 45%).'},
  {id:'mirrorGiant',tree:'titan',name:'거울 세계의 검',tier:'prismatic',vals:{power:1,length:2.4,width:90,delayMs:250},description:'검이 한 바퀴 돌 때마다 {text=나를 기준으로 검 반대편에 거대 검이 나타나} 한 번 베어 {atk=100%} 피해를 줍니다.'},
  {id:'reflexSplit',tree:'lance',name:'반사 신경 1000%',tier:'transcendent',vals:{count:3,power:.75,spread:.4,speed:560,flightMs:1300},description:'검으로 적 투사체를 치면 {text=3개로 갈라져 적에게 되돌아갑니다}. 갈라진 투사체마다 {atk=75%} 피해를 줍니다.'},
  {id:'blackHoleTip',tree:'lance',name:'블랙홀 칼끝',tier:'transcendent',vals:{durationMs:2000,intervalMs:250,power:.3,radius:210,pull:160,pullMs:50,cooldownMs:4000},description:'{text=검 끝으로 적을 처치하면 그 자리에 2초 동안 블랙홀이 열려} 주변 적을 빨아들이고 0.25초마다 {atk=30%} 피해를 줍니다(4초에 한 번).'},
  {id:'lightTrail',tree:'lance',name:'빛의 궤적',tier:'transcendent',vals:{durationMs:2000,power:.75,intervalMs:1000,width:46,segmentMs:120},description:'{text=검이 스친 자리에 2초 동안 빛의 선이 남습니다}. 빛의 선을 밟은 적에게 {atk=75%} 피해를 주며, 같은 적에게는 1초에 한 번 적용됩니다.'},
  {id:'critBlessing',tree:'titan',name:'치명타의 축복',tier:'transcendent',vals:{chance:1,damage:.5},description:'치명타 확률이 {crit=100%}가 되고, 원래 {crit} 확률 1%마다 치명타 피해가 {critDmg=+0.5%} 늘어납니다.'},
  {id:'superCrit',tree:'lance',name:'슈퍼 치명타',tier:'transcendent',vals:{chance:.2,damage:2},description:'{crit} 발동 시 {text=20% 확률로} 슈퍼 {crit}가 터져 치명타 피해가 {critDmg=2배}가 되고 {crit} 발동 효과도 2배로 적용됩니다.'},
  {id:'nukeChain',tree:'storm',name:'핵폭발 연쇄',tier:'transcendent',vals:{power:1,radius:110,scale:1.3,chains:3,delayMs:600},description:'처치한 적이 0.6초 뒤 폭발해 주변에 {atk=100%} 피해를 줍니다. {text=폭발로 적을 처치하면 크기와 피해를 1.3배씩 키워} 최대 3번 이어집니다.'},
  {id:'damageCompound',tree:'titan',name:'피해량 복리',tier:'transcendent',vals:{step:1.075,max:1.75,windowMs:1000},description:'{text=같은 적을 1초 안에} 다시 맞힐 때마다 그 적에게 주는 피해에 1.075배를 곱합니다({text=최대 1.75배}). 1초간 못 맞히면 초기화됩니다.'},
  {id:'deathDomino',tree:'titan',name:'죽음의 도미노',tier:'prismatic',vals:{intervalMs:1500,range:900},description:'적을 처치하면 {text=체력이 가장 적은 다른 일반 적도 처치}합니다(1.5초마다).'},
  {id:'heavenSmite',tree:'titan',name:'천벌',tier:'transcendent',vals:{intervalMs:3000,hp:.12,minPower:3,bossPower:10,range:900,delayMs:350,radius:180},description:'3초마다 주변에서 최대 체력이 {text=가장 높은 적에게 황금 검}이 떨어져 {text=넓은 범위의 적에게} 그 적의 최대 {hp=12%}(정예·보스는 현재 체력의 12%)만큼 피해를 줍니다(최소 {atk=300%}, 보스는 {atk=1000%}까지).'},
  {id:'doomRoulette',tree:'storm',name:'파멸의 룰렛',tier:'transcendent',vals:{intervalMs:25000,spinMs:2200,jackpotWeight:5,jackpotLuckMax:12,jackpotXp:320,multMax:8,doomPower:6,doomBossPower:5,doomBossStunMs:2000,bumperShield:2,bumperSpeed:2,bumperHitPower:2.5,bumperHitRadius:125,bumperPush:1100,bumperHitIcdMs:350,bumperPopPower:6,bumperPopRadius:340,bumperPopInvulnMs:1000,gravityMs:900,gravityPower:5.5,gravitySlow:.5,gravitySlowMs:1500,frenzyMs:8000,frenzyDamage:.8,frenzySpin:1.6,range:950},description:'25초마다 전투를 멈추고 화면 중앙에 파멸의 룰렛을 돌립니다. {detail=황금 잭팟|아래 4개 파멸 효과를 모두 발동하고 경험치를 대량으로 얻습니다.}, {detail=×2 충전|다음 파멸의 룰렛 피해와 범위가 2배로 누적됩니다(최대 8배).}, {detail=대파멸 폭발|전장 전체에 {atk=600%} 피해를 주고 보스는 {atk=500%} 피해와 함께 {text=2초 동안 기절}시킵니다.}, {detail=파멸의 범퍼카|최대 {hp=200%} {shield}을 얻고 유지되는 동안 {speed=2배}로 달리며 부딪힌 적에게 {atk=250%} 폭발 피해와 밀침을 줍니다. 보호막이 깨지면 {atk=600%} 대폭발과 1초 무적이 발동합니다.}, {detail=중력 붕괴|전장의 적을 한 점으로 끌어모아 {atk=550%} 피해를 주고 1.5초 동안 {slow=50%} 느려지게 합니다.}, {detail=광란의 심판|8초 동안 주는 피해가 {damage=80%} 늘고 검 회전이 {spin=60%} 빨라지며 모든 스킬과 주문의 재사용 대기시간이 계속 초기화됩니다.}'},
  {id:'blindRoulette',tree:'storm',name:'블라인드 룰렛',tier:'transcendent',vals:{intervalMs:12000,spinMs:1800,sawPower:.75,sawTickMs:220,sawInner:170,sawOuter:350,sawPush:260,jackpotWeight:6,jackpotLuckMax:13,jackpotPower:5,jackpotRadius:150,jackpotSpeed:640,jackpotFlightMs:2200,jackpotXp:200,shatterPower:3.4,shatterRadius:550,shatterSlow:.55,shatterSlowMs:2000,healPerSec:.05,healMs:5000,healPush:850,healPushRadius:280,boltTargets:12,boltPower:3,boltRange:900,blindMs:3500,blindSlow:.55,blindDamage:.5,range:950},description:'12초마다 1.8초 동안 화면 중앙을 덮는 거대한 톱니 룰렛이 돌아가며, 회전하는 톱니 날에 닿은 적에게 0.22초마다 {atk=75%} 피해를 줍니다. {detail=황금 잭팟|거대 룰렛 원판이 투사체가 되어 전장을 관통하며 {atk=500%} 피해를 주고 적 투사체를 지우며 경험치를 얻습니다.}, {detail=섬광 파쇄|기사 중심에서 거대한 충격파가 뻗어나가 {atk=340%} 피해를 주고 2초 동안 {slow=55%} 느려지게 하며 적 투사체를 모두 지웁니다.}, {detail=생명의 축복|5초 동안 초당 최대 {hp=5%}를 회복하고 주변 적을 밀쳐냅니다.}, {detail=연쇄 벼락|주변 적 최대 12명에게 {atk=300%} 낙뢰 피해를 줍니다.}, {detail=암흑 실명|3.5초 동안 전장의 적을 실명시켜 이동을 {slow=55%} 늦추고 공격을 막으며 주는 피해가 {damage=50%} 늘어납니다.}'},
  {id:'fateFloorRoulette',tree:'storm',name:'운명의 발판',tier:'transcendent',vals:{intervalMs:6000,spinMs:1400,radius:380,jackpotWeight:5.5,jackpotLuckMax:12,jackpotPower:4.5,jackpotBlastRadius:380,jackpotXp:120,beamPower:3.8,beamLen:950,beamSpread:45*Math.PI/180,blastPower:3.2,blastRadius:380,blastPush:900,boltCount:6,boltPower:2.4,boltRange:620,boltRadius:75,freezePower:2.2,freezeMs:2500},description:'6초마다 기사 발밑에 원형 룰렛 발판이 돌아갑니다. {detail=황금 잭팟|전방위 파멸 광선과 대폭발로 {atk=450%} 피해를 주고 경험치를 얻습니다.}, {detail=파멸 광선|멈춘 칸 방향으로 화면 끝까지 뻗는 광선으로 {atk=380%} 피해를 줍니다.}, {detail=발밑 대폭발|발판 범위에 {atk=320%} 충격파 피해를 주고 적을 강하게 밀쳐냅니다.}, {detail=추적 낙뢰|주변 적 최대 6명의 머리 위에 {atk=240%} 낙뢰를 떨어뜨립니다.}, {detail=빙결 발판|발판 안의 모든 적에게 {atk=220%} 피해를 주고 {text=보스를 포함해 2.5초 동안 얼립니다}.}'},
  {id:'painEcho',tree:'resolve',name:'고통의 메아리',tier:'transcendent',vals:{share:0.12,delayMs:2000,echoes:5,stunMs:2000,max:240},description:'적에게 피해를 주면 머리 위에 칼 표식 5개가 생겨 2초마다, 또는 내 검으로 맞힐 때마다 하나씩 박히며 준 피해의 12%를 다시 입힙니다.  마지막 칼이 박히면 {text=2초 동안 기절}시킵니다.'},
  {id:'bossPunch',tree:'titan',name:'보스 원펀맨',tier:'gold',vals:{max:50,power:.4},description:'일반 적을 처치할 때마다 {text=힘을 모읍니다}(최대 50회). {text=보스를 처음 맞히면 모은 힘을 모두 써서} 처치한 적 하나당 {atk=40%} 피해를 더 줍니다.'},
  {id:'bloodStorm',tree:'titan',name:'피의 폭풍',tier:'prismatic',vals:{targets:3,range:320,intervalMs:1000,bleed:.25},description:'{text=출혈 중인 적을 때리면 주변 적 최대 3명에게 같은 출혈을 옮깁니다}(1초에 한 번). 출혈 피해가 {damage=25%} 늘어납니다.'},
  {id:'cooldownDecor',tree:'skill',name:'졸음 쿨타임',tier:'transcendent',vals:{cooldownCut:.3,sleepChance:.01,sleepMs:5000,invulnMs:1000},description:'모든 스킬과 주문의 재사용 대기시간이 {cd=30%} 감소합니다. {text=스킬·주문을 쓸 때 1% 확률로 5초 동안 잠들어} 움직이거나 시전할 수 없으며, {text=잠들면 1초 동안 무적이 됩니다}.'},
  {id:'volleyCast',tree:'skill',name:'일제 사격',tier:'transcendent',vals:{damage:.25,intervalMs:2000,maxExtra:4},description:'스킬을 쓰면 사거리와 관계없이 {text=준비된 다른 스킬이 같은 방향으로 최대 4개 함께 나갑니다}. 함께 나간 스킬의 피해가 {damage=25%} 늘어납니다(2초마다).'},
  {id:'cloneMastery',tree:'lance',name:'분신술 극의',tier:'transcendent',needsMove:true,vals:{count:4,durationMs:3000,power:.35,offset:90,max:4},description:'\'돌진 베기\'를 쓸 때마다 {text=사방에 분신 4명이 나타나} 3초 동안 {atk=35%} 피해를 주며 싸웁니다({text=최대 4명}).'},
  {id:'bossSummonTicket',tree:'skill',name:'보스 소환권',tier:'transcendent',vals:{rewards:2},description:'{text=보스전이 비어 있을 때 무작위 보스 1마리를 소환합니다}. 그 보스를 처치하면 {text=자수정 이상 증강 선택을 2회 얻습니다}.'},
  {id:'giantEvolution',tree:'titan',name:'거인화 3단 변신',tier:'transcendent',vals:{size:.04,damage:.025,maxStacks:15},description:'{text=레벨이 오를 때마다} 몸과 검 크기가 4%, 주는 피해가 {damage=2.5%} 늘어납니다({text=최대 15회 중첩}).'},
  {id:'antBody',tree:'resolve',name:'개미 군단화',tier:'transcendent',vals:{bodyScale:.34,movement:.25},description:'{text=몸 크기가 1/3}로 줄어들고 {speed=25%} 빨라집니다. {len}는 {text=줄어들지 않습니다}.'},
  {id:'allyConvert',tree:'storm',name:'적 아군화',tier:'gold',vals:{chance:.15,durationMs:10000,power:.3,intervalMs:900,radius:110,max:3},description:'일반 적을 처치하면 15% 확률로 그 자리에 {text=영혼 인형이 10초 동안 남아} 주변 적에게 0.9초마다 {atk=30%} 피해를 줍니다(최대 3개).'},
  {id:'miniBossFriend',tree:'titan',name:'보스 친구',tier:'prismatic',vals:{intervalMs:30000,durationMs:10000,leashRadius:320,moveSpeed:520,recoveryMs:950,slash:{len:220,spread:130*Math.PI/180,power:1.1,windup:250},dash:{len:400,width:46,power:1.45,windup:300,speed:900},wave:{len:520,width:32,power:1.1,speed:620,spread:22*Math.PI/180}},description:'30초마다 10초 동안 {text=아군 미니 검성이 주변 적을 추격}하며 부채꼴 참격({atk=110%}), 발도 돌진({atk=145%}), 3갈래 검기({atk=110%})를 번갈아 씁니다. 한 번의 검기 발사에 같은 적은 한 번만 맞습니다.'},
  {id:'pacifistCounter',tree:'resolve',name:'무결의 역습',tier:'prismatic',vals:{quietMs:5000,intervalMs:10000,power:2.5,range:900,maxTargets:35},description:'5초 동안 {text=피해를 받지 않은 상태에서 움직이면} 가까운 적 최대 35명에게 {atk=250%} 피해를 줍니다(10초마다).'},
  {id:'bodyBashKing',tree:'titan',name:'몸통 박치기 왕',tier:'transcendent',vals:{speedRatio:.85,power:.75,push:1000,intervalMs:600},description:'{text=최고 속도의 85% 이상으로 움직일 때} 적과 부딪히면 충돌 피해를 막고, 적에게 {atk=75%} 피해를 주며 밀쳐냅니다(적마다 0.6초).'},
  {id:'magnetMan',tree:'resolve',name:'자석 인간',tier:'transcendent',vals:{radius:130,max:4,orbitMs:700,power:.75,speed:650,flightMs:1400},description:'내 주위 자기장이 {text=적 투사체를 최대 4개까지 붙잡아} 0.7초 동안 회전시킨 뒤 {text=가장 가까운 적에게 날려} {atk=75%} 피해를 줍니다.'},
  {id:'glassCannonApex',tree:'titan',name:'유리 대포의 극치',tier:'transcendent',vals:{hpScale:.25,wardIntervalMs:3000,damage:2},description:'최대 {hp=25%}로 {text=줄어드는 대신} {text=3초마다 공격 1회를 막는 방어막}을 얻고 주는 모든 피해가 {damage=2배}로 늘어납니다.'},
  {id:'selfDestruct',tree:'titan',name:'자폭 버튼',tier:'prismatic',vals:{hpBelow:.2,power:4,intervalMs:25000,range:900,maxTargets:35},description:'{hp} 20% 이하일 때 주문을 쓰면 {hp} {text=1을 남기고 자폭해} 가까운 적 최대 35명에게 {atk=400%} 피해를 줍니다(25초마다).'},
  {id:'augmentCopier',tree:'skill',name:'증강 복사기',tier:'gold',vals:{copies:1},description:'{text=보유한 중첩 가능 증강 중 무작위 1개를 한 번 더 얻습니다}. 중첩 가능한 증강이 없으면 무작위 골드 증강 1개를 얻습니다.'},
  {id:'gamblerChest',tree:'skill',name:'도박사의 상자',tier:'prismatic',vals:{intervalMs:20000,durationMs:15000,heal:.25,damage:.5,buffMs:10000,xpShare:.25,spawnDist:260},description:'20초마다 근처에 상자가 나타납니다. 열면 {text=체력 25% 회복, 10초간 주는 피해 +50%, 다음 레벨에 필요한 경험치의 25% 중 하나}를 얻습니다.'},
  {id:'lilliput',tree:'titan',name:'소인국',tier:'prismatic',vals:{sizeScale:.5,slow:.85,knockback:2},description:'{text=일반 적과 정예의 크기가 절반}이 됩니다. 적이 {slow=15%} 느려집니다. 적에게 주는 {text=밀쳐내기가 2배}가 됩니다.'},
  {id:'brobdingnag',tree:'resolve',name:'거인국',tier:'gold',vals:{sizeScale:1.5,xp:1.5,enemyHp:1.2},description:'{text=일반 적과 정예가 1.5배 커지고} 보스를 포함한 모든 적의 {hp}이 20% 늘어나는 대신 {text=경험치 획득량이 1.5배}가 됩니다.'},
  {id:'endlessLevelUp',tree:'skill',name:'무한 레벨업',tier:'transcendent',vals:{xp:2,statScale:.7},description:'{text=경험치 획득량이 2배}가 되는 대신 레벨업으로 오르는 {hp}과 {atk}이 30% 줄어듭니다.'},
  {id:'speedrunMode',tree:'storm',name:'스피드런',tier:'gold',vals:{movement:.15,spin:.15,enemySpeed:1.25,xp:1.25},description:'내 {speed=15%}, 검 회전이 {spin=15%} 빨라지고 {text=경험치 획득량이 1.25배}가 되는 대신 적 이동 속도가 1.25배 빨라집니다.'},
  {id:'creatorGift',tree:'skill',name:'제작자의 선물',tier:'transcendent',vals:{damagePerSilver:.075,spinPerSilver:.075,maxSilver:10},description:'보유한 {text=실버 증강 1개당} 주는 피해가 {damage=7.5%} 늘고 검이 {spin=7.5%} 빨리 돕니다({text=최대 10개 적용}).'},
  {id:'bladeTempest',tree:'storm',name:'칼바람 회오리',tier:'transcendent',vals:{durationMs:1000,damage:.25,range:760,push:360,maxTargets:30},description:'검이 한 바퀴 돌 때마다 {text=화면 안의 일반 적이 1초 동안 검 회전 방향으로 휩쓸리며}, 그동안 받는 피해가 {def=25%} 늘어납니다.'},
  {id:'rpsSword',tree:'titan',name:'가위바위보 검',tier:'transcendent',vals:{intervalMs:5000,damage:1.25,hammerKnock:3,hammerStunMs:800,greatLength:2,daggerSpin:1.4,daggerPower:.65},description:'{text=5초마다 무기가 바뀝니다}. 검 피해가 {sword=1.25배}로 늘어납니다.\n{detail=망치|적을 {text=3배 멀리 밀쳐내고} {text=0.8초 동안 기절}시킵니다.} · {detail=대검|{text=검 길이가 2배}로 늘어납니다.} · {detail=쌍단검|{text=단검 2자루}가 {text=1.4배 빠르게} 돌며, 각각 {text=공격력의 65%} 피해를 줍니다.}'},
  {id:'elasticArm',tree:'lance',name:'고무고무 팔',tier:'prismatic',vals:{intervalMs:5000,power:2,range:850,width:52,extendMs:250,retractMs:200},description:'5초마다 검이 {text=가장 먼 적을 향해 길게 늘어나며} 닿는 적마다 {atk=200%} 피해를 한 번 주고 돌아옵니다.'},
  {id:'weaponThief',tree:'lance',name:'무기 도둑',tier:'transcendent',vals:{durationMs:5000,cooldownMs:12000,damage:1.5,length:1.6,wavePower:.75,waveLen:420,waveWidth:70},description:'{text=정예나 보스를 맞히면} 5초간 검이 {len=1.6배} 길어지고 {sword=1.5배} 피해를 줍니다. 검이 한 바퀴 돌 때마다 전방에 {atk=75%} {text=검기를 쏩니다}(적마다 12초).'},
  {id:'spaceDefense',tree:'resolve',name:'우주 방위대',tier:'transcendent',needsAugment:['extraBlade','bladeStorm'],vals:{power:.75,push:1500,intervalMs:750,widthScale:2},description:'{text=추가 검이 방패로 바뀌어 적 투사체를 막습니다}. 방패에 닿은 일반 적에게 {atk=75%} 피해를 주고 밀쳐냅니다(적마다 0.75초).'},
  {id:'fidgetSpinner',tree:'storm',name:'피젯 스피너',tier:'transcendent',vals:{spin:.1,stepMs:1000,maxStacks:9,resetMs:1000,minTurnRad:1.2},description:'{text=원을 그리며 움직이는 동안} 1초마다 검이 {spin=10%} 빨리 돕니다(최대 90%). {text=원 운동을 1초 동안 멈추면 초기화됩니다}.'},
  {id:'chainsawMode',tree:'titan',name:'전기톱 모드',tier:'transcendent',vals:{arcDeg:60,rehitMs:100,power:.2,vibeHz:12},description:'{text=검이 회전하지 않고 앞쪽 60도 안에서 빠르게 진동하며}, 닿은 적에게 0.1초마다 {atk=20%} 피해를 줍니다.'},
  {id:'invisibleGiantBlade',tree:'titan',name:'투명 인간과 거대한 칼',tier:'transcendent',vals:{bodyScale:.25,lengthScale:3,hpScale:.5},description:'{text=몸 크기가 1/4로 줄고} 검이 {len=3배} 길어지는 대신 최대 {hp}이 절반으로 줄어듭니다.'},
  {id:'boomerangMain',tree:'lance',name:'부메랑 회전',tier:'transcendent',vals:{intervalMs:2000,flightMs:850,range:780,power:1.5},description:'2초마다 {text=검 1자루가 번갈아 앞쪽으로 날아갔다 돌아오며}, 경로의 적에게 {atk=150%} 피해를 줍니다.'},
  {id:'tipFishing',tree:'lance',name:'칼끝 낚시',tier:'prismatic',vals:{max:3,durationMs:2000,damage:1.5,pullSpeed:420},description:'검 끝에 맞은 일반 적 최대 3명이 2초 동안 내 이동을 따라 끌려다니며, 그동안 {def=1.5배} 피해를 받습니다.'},
  {id:'resonanceBell',tree:'resolve',name:'공명 종소리',tier:'transcendent',vals:{hits:10,bossDelayMs:1000,range:900,icdMs:2000},description:'{text=검이 10번 적중하면} 화면 안 일반·정예 적의 공격 준비를 끊습니다. {text=보스의 공격 예고는 1초 길어집니다}(2초마다).'},
  {id:'laserPointer',tree:'lance',name:'레이저 포인터',tier:'transcendent',vals:{intervalMs:200,power:0.4,len:950,width:24},description:'{text=검 끝에서 화면 끝까지 레이저가 뻗어}, 닿은 적에게 0.2초마다 {atk=20%} 피해를 줍니다.'},
  {id:'swordChorus',tree:'storm',name:'검들의 합창',tier:'prismatic',vals:{minExtra:3,intervalMs:10000,durationMs:2000,power:2.25,lengthScale:3},description:'{text=추가 검이 3자루 이상이면} 10초마다 2초 동안 합체해 {len=3배} 길이의 {text=빛의 검 1자루로} 한 바퀴 돌며 {atk=225%} 피해를 줍니다.'},
  {id:'zeroGravitySpin',tree:'storm',name:'무중력 회전',tier:'transcendent',vals:{damage:.4,rx:180,ry:110,speed:2.4},description:'검이 {text=몸에 붙지 않고 내 주위를 8자 궤도로 날아다니며 돕니다}. 검 피해가 {sword=40%} 늘어납니다.'},
  {id:'fireworkBlade',tree:'storm',name:'폭죽 칼날',tier:'gold',vals:{power:.5,radius:130,stunMs:500,slow:.7,slowMs:2000,bleed:.13,bleedMs:2000},description:'검으로 적을 처치하면 {text=폭죽이 터져 주변에} {atk=50%} 피해를 주고, 0.5초 기절, 2초 동안 {slow=30%} 둔화, 2초 동안 매초 {atk=13%} 출혈 중 {text=하나를 무작위로 겁니다}.'},
  {id:'snowballSword',tree:'titan',name:'눈덩이 검',tier:'prismatic',vals:{length:.04,max:.5},description:'{text=검으로 적을 처치할 때마다} 검이 {len=4%} 길어집니다(최대 50%). {text=피해를 받으면 원래 크기로 돌아갑니다}.'},
  {id:'clockHands',tree:'storm',name:'시계바늘',tier:'transcendent',vals:{sectors:12,power:.3,rehitMs:300,len:420,width:44,minGapMs:100},description:'검이 {text=시계의 정시 방향 12곳을 지날 때마다} 그 방향으로 검기를 쏴 {atk=30%} 피해를 줍니다. 같은 적은 0.3초에 한 번 맞습니다.'},
  {id:'bladeCloneBug',tree:'storm',name:'칼날 복제 버그',tier:'prismatic',needsAugment:['parry','reflexSplit','eraserSword'],vals:{durationMs:3000,power:.3,max:8,orbit:135,scale:.55},description:'{text=검으로 쳐내거나 지운 적 투사체가 작은 아군 검으로 바뀌어} 3초 동안 내 주위를 돌며 {atk=30%} 피해를 줍니다(최대 8자루).'},
  {id:'anchorHook',tree:'resolve',name:'생명의 닻 낚시',tier:'gold',needsAugment:'lifeAnchor',vals:{radius:260,stunMs:2000,maxTargets:10},description:'\'생명의 닻\'으로 살아나면 원래 자리 주변의 적이 닻 자리로 끌려오고 2초 동안 기절합니다.'},
  {id:'enemyInfighting',tree:'storm',name:'적 내분',tier:'gold',vals:{intervalMs:10000,share:.3,maxTargets:6,durationMs:4000,power:.3,hitMs:500,range:850},description:'10초마다 화면 안 {text=일반 적의 30%(최대 6명)가 4초 동안 혼란에 빠져 서로 부딪히며} 0.5초마다 {atk=30%} 피해를 주고받습니다.'},
  {id:'aoeAbsorb',tree:'resolve',name:'광역 흡수',tier:'gold',vals:{power:2,cooldownMs:4000},description:'{text=적의 광역 피해를 막고 공격 범위를 저장}합니다(4초마다, 하나만 저장). {text=다음 검 적중 지점}에 같은 크기로 폭발을 일으켜 {atk=200%} 피해를 줍니다.'},
  {id:'shotBetrayal',tree:'resolve',name:'투사체 아군화',tier:'gold',vals:{intervalMs:1000,minAgeMs:300,power:.75,speed:520,flightMs:1500},description:'1초마다 나와 {text=가장 가까운 적 투사체 하나가 아군 투사체로 바뀌어} 쏜 적에게 되돌아가 {atk=75%} 피해를 줍니다.'},
  {id:'gravityToy',tree:'titan',name:'중력 장난감',tier:'gold',vals:{intervalMs:8000,durationMs:2000,speed:150},description:'8초마다 2초 동안 {text=맵의 중력이 무작위 방향으로 쏠려}, 모든 적과 적 투사체가 그 방향으로 미끄러집니다.'},
  {id:'miniBoss',tree:'lance',name:'보스 미니화',tier:'prismatic',vals:{sizeScale:.5,hpCut:0.25,speedScale:1.3},description:'{text=보스가 절반 크기로 작아지고} 최대 {hp}이 25% 줄어드는 {text=대신} 1.3배 빨라집니다.'},
  {id:'xpBomb',tree:'storm',name:'경험치 폭탄',tier:'prismatic',vals:{fuseMs:10000,power:.25,radius:110,maxPerTick:5},description:'적이 떨어뜨린 경험치 결정을 10초 동안 먹지 않으면 폭발해 주변 적에게 {atk=25%} 피해를 주고 사라집니다.'},
  {id:'monsterPacman',tree:'resolve',name:'몬스터 팩맨',tier:'gold',vals:{hpBelow:.15,heal:.01},description:'{hp} 15% 이하인 일반 적에게 {text=몸으로 부딪히면 접촉 피해를 받지 않고 즉시 처치하고} {hp=1%}를 회복합니다.'},
  {id:'mirrorRoom',tree:'lance',name:'거울 방',tier:'gold',vals:{intervalMs:15000,durationMs:5000,damage:.25,extraFlightMs:1000},description:'15초마다 5초 동안 맵 테두리가 거울이 됩니다. 내 투사체와 날아가는 검기가 테두리에 닿으면 한 번 튕겨 나오며 피해가 {damage=+25%} 늘어납니다.'},
  {id:'hpSwap',tree:'resolve',name:'체력바 교환',tier:'gold',vals:{intervalMs:30000,range:900},description:'30초마다 {text=나보다 체력 비율이 높은 일반 적 중} 체력이 가장 많은 적과 {text=남은 체력의 비율을 맞바꿉니다}.'},
  {id:'knockbackBilliards',tree:'titan',name:'무한 넉백 당구',tier:'transcendent',vals:{power:.75,bounce:1.1,maxBounces:2,maxHits:12,minSpeed:60},description:'밀려난 적이 {text=벽에 닿으면 최대 2번 반대편으로 튕겨 나갑니다}. 튕긴 적이 다른 적과 부딪히면 {atk=75%} 피해를 주고 함께 밀어냅니다.'},
  {id:'godParry',tree:'lance',name:'패링의 신',tier:'transcendent',vals:{power:2.5,stunMs:3000,normalCooldownMs:1000,bossStunMs:1000,bossCooldownMs:8000},description:'{text=공격을 준비하는 적을 검으로 맞히면} 공격을 끊고 {atk=250%} 반격 피해를 주며 3초 동안 기절시킵니다(적마다 1초, 보스는 1초 기절·8초마다).'},
  {id:'gemcutter',tree:'skill',name:'보석 세공사',tier:'gold',vals:{chance:.03,xp:60},description:'{text=경험치 결정이 떨어질 때} 3% 확률로 황금 보석이 섞여 나옵니다. 황금 보석을 획득하면 모든 스킬과 주문의 남은 {cd}이 초기화됩니다.'},
  {id:'bossOnePlusOne',tree:'skill',name:'보스 1+1',tier:'prismatic',vals:{hpScale:.6,rewards:2},description:'다음 보스전에 {text=보스 2마리가 각각} {hp=60%} 상태로 함께 등장합니다. 두 보스를 모두 처치하면 {text=보스 처치 보상을 2회 얻습니다}.'},
  {id:'discoBall',tree:'storm',name:'디스코 볼',tier:'transcendent',vals:{intervalMs:3000,rays:8,power:3,stunMs:1000,hitDamage:1.7,hitStunMs:3000,hitPush:1600,width:36,orbitScale:1.55},description:'{text=검이 디스코 볼로 변해} {sword=1.7배} 피해를 주고 {text=3초 동안 기절시키며 멀리 밀쳐냅니다}. 1.5초마다 레이저 8줄을 쏴} {atk=300%} 피해를 주고 {text=1초 동안 기절시킵니다}.'},
  {id:'catPunch',tree:'titan',name:'고양이 펀치',tier:'prismatic',vals:{hits:5,power:1.5,push:1600,radius:130},description:'{text=검이 5번 적중할 때마다} 거대한 앞발이 튀어나와 주변 적에게 {atk=150%} 피해를 주고 {text=일반 적을 멀리 날려 보냅니다}.'},
  {id:'meteorStep',tree:'storm',name:'메테오 스텝',tier:'transcendent',vals:{stepDist:430,intervalMs:600,delayMs:500,power:1.25,radius:120},description:'{text=일정 거리를 이동할 때마다 내 뒤쪽에 운석이 떨어져} {atk=125%} 피해를 줍니다(0.6초마다).'},
  {id:'fearGaze',tree:'lance',name:'공포의 눈빛',tier:'transcendent',vals:{range:380,spreadDeg:70,durationMs:2000,damage:.25,cooldownMs:5000},description:'{text=이동 방향 앞의 일반 적이 2초 동안 공포에 질려 도망가며}, 그동안 받는 피해가 {def=25%} 늘어납니다(적마다 5초에 한 번).'},
  {id:'danceTime',tree:'resolve',name:'무적의 댄스타임',tier:'prismatic',vals:{stillMs:2000,stillSpeed:20,heal:.04,intervalMs:1000,range:380,pull:90},description:'2초 동안 제자리에 서 있으면 매초 {hp=+4%}, 주변 일반 적을 내 쪽으로 끌어당깁니다.'},
  {id:'giantBoulder',tree:'titan',name:'거대 돌덩이 소환',tier:'prismatic',vals:{intervalMs:12000,power:2.5,radius:85,range:1400,speed:540,push:1200,selfPush:550},description:'12초마다 {text=맵 한쪽에서 거대한 돌덩이가 굴러와} 경로의 적에게 {atk=250%} 피해를 주고 밀어냅니다. 나도 맞으면 밀려납니다.'},
  {id:'copyPaste',tree:'storm',name:'복사 붙여넣기',tier:'transcendent',vals:{durationMs:5000,power:.35,intervalMs:700,radius:120,max:5},description:'적을 처치하면 그 자리에 {text=복제 영혼이 5초 동안 남아} 0.7초마다 주변 적에게 {atk=35%} 피해를 줍니다(최대 5마리).'},
  {id:'goldSupremacy',tree:'titan',name:'황금 만능주의',tier:'transcendent',vals:{step:10,damage:.05,max:.5},description:'{text=바닥에 남아 있는 경험치 결정 10개마다} 주는 피해가 {damage=5%} 늘어납니다(최대 50%).'},
  {id:'runawayTrain',tree:'titan',name:'폭주 기관차',tier:'prismatic',vals:{chargeMs:2000,power:1,push:1100,rehitMs:700,radius:65,maxTurnCos:.92},description:'{text=직선으로 2초 넘게 달리면} 앞쪽에 방패가 생겨 닿은 적에게 {atk=100%} 피해를 주고 밀쳐냅니다(적마다 0.7초). {text=방향을 틀면 사라집니다}.'},
  {id:'sonicBlast',tree:'storm',name:'스킬 기폭',tier:'transcendent',vals:{power:1.15,radius:200,slow:.5,slowMs:2000,icdMs:500},description:'{text=스킬을 쓸 때마다 내 주위에 폭발이 퍼져} 주변 적에게 {atk=115%} 피해를 주고 2초 동안 {slow=50%} 느리게 합니다(0.5초마다).'},
  {id:'mysteryBoxAddict',tree:'skill',name:'랜덤 박스 중독',tier:'prismatic',vals:{intervalMs:15000,count:3,spawnDist:140,durationMs:15000},description:'15초마다 근처에 물음표 상자가 나타납니다. 상자를 열면 {text=무작위 주문 3개가} {cd} 없이 {text=동시에 발동합니다}.'},
  {id:'elementalist',tree:'storm',name:'원소 술사',tier:'prismatic',vals:{intervalMs:5000,power:1,radius:240,burn:.25,burnMs:3000,rootMs:1000,push:900,chain:3,chainRange:260},description:'5초마다 불(3초 동안 매초 {atk=25%} 화상), 덩굴(1초 속박), 번개(주변 3명에게 {atk=50%} 추가 방전), 바람(밀쳐내기) {text=오라가 순서대로 터져} 주변 적에게 {atk=100%} 피해를 줍니다.'},
  {id:'extraOfferSlots',tree:'skill',name:'무한 증강 슬롯',tier:'prismatic',vals:{size:5},description:'일반 증강과 보스 보상의 {text=선택지가 2장씩 늘어납니다}.'},
  {id:'timeLoop',tree:'resolve',name:'타임 루프',tier:'prismatic',vals:{windowMs:4000,intervalMs:30000},description:'피해를 받으면 {text=맞기 전 체력}을 기록합니다(30초마다). 4초 뒤 체력이 더 낮으면 {text=기록한 체력까지 회복}합니다.'},
  {id:'accelZone',tree:'storm',name:'가속 구역',tier:'transcendent',vals:{durationMs:5000,radius:240,rate:1.75},description:'스킬을 쓰면 {text=그 자리에 5초 동안 시간 왜곡 지대가 생깁니다}. 지대 안에서는 스킬의 {cd} {text=회복 속도가 1.75배로 늘어납니다}.'},
  {id:'spaceSlash',tree:'lance',name:'공간 절단',tier:'prismatic',vals:{chance:.15,delayMs:1000,power:1.25,len:260,width:56,icdMs:400},description:'기본 검이 적중할 때 15% 확률로 {text=적중 지점에 균열이 생겨}, 1초 뒤 그 선을 따라 {atk=125%} 피해를 줍니다(0.4초마다).'},
  {id:'teleportStrike',tree:'lance',name:'텔레포트 평타',tier:'prismatic',vals:{intervalMs:3000,power:1.5,behindGap:45},description:'3초마다 다음 검 적중 시 맞힌 적의 등 뒤로 순간이동하며 확정 {crit}로 {atk=150%} 피해를 줍니다.'},
  {id:'speedSwitch',tree:'storm',name:'배속 스위치',tier:'transcendent',vals:{stillMs:800,stillSpeed:20,enemySlow:.4,radius:380,buffMs:2000,moveBoost:.25,spinBoost:.25},description:'{text=0.8초 동안 멈춰 서면} 주변 적과 투사체가 {slow=60%} 느려집니다. {text=다시 움직이면} 2초 동안 {speed=1.25배} 빨라지고 검이 {spin=25%} 빨리 돕니다.'},
  {id:'borrowedPower',tree:'titan',name:'미래에서 빌린 힘',tier:'transcendent',vals:{damage:1.5,intervalMs:30000,penaltyMs:5000,penaltyDamage:.5},description:'주는 모든 피해가 {damage=1.5배}로 늘지만, {text=30초마다 5초 동안은} {damage=0.5배}로 줄어듭니다.'},
  {id:'critLotto',tree:'lance',name:'치명타 로또',tier:'transcendent',vals:{chance:.1,critDamage:5},description:'기본 치명타 확률이 {crit=10%}, 치명타 피해가 {critDmg=5배}가 됩니다. {text=10%를 넘긴 치명타 확률 1%마다} 치명타 피해가 {critDmg=0.5%} 늘어납니다.'},
  {id:'deathAuction',tree:'resolve',name:'죽음의 경매',tier:'transcendent',vals:{durationMs:10000,kills:6},description:'피해를 받으면 {text=10초간 받는 피해를 미룹니다}. 그동안 {text=적 6명을 처치}하면 쌓인 피해가 사라지고, 못 하면 한꺼번에 받습니다.'},
  {id:'delayStamp',tree:'titan',name:'지연 폭발 도장',tier:'transcendent',vals:{delayMs:3000,damage:1.4},description:'검 피해가 {text=바로 들어가지 않고 3초 동안 쌓였다가} {sword=1.4배}로 한꺼번에 터집니다.'},
  {id:'mirrorGuard',tree:'resolve',name:'거울 방패',tier:'gold',vals:{charges:3,regenMs:4000,radius:60,power:.6,speed:600,flightMs:1800},description:'거울 조각 3개가 {text=적 투사체를 하나씩 되돌려 쏜 적에게} {atk=60%} 피해를 줍니다. 쓴 조각은 4초마다 하나씩 채워집니다.'},
  {id:'concaveMirror',tree:'resolve',name:'오목 거울',tier:'prismatic',needsAugment:'mirrorGuard',vals:{charges:5,regenMs:2500,power:2,range:700,speed:1.5,minSpeed:450,flightMs:2000},description:'\'거울 방패\'의 {text=조각이 5개로 늘고} 2.5초마다 하나씩 채워집니다. 되돌린 투사체는 가까운 적 방향으로 날아가 적중 시 {atk=200%} 피해를 줍니다.'},
  {id:'dimShield',tree:'resolve',name:'차원 방패',tier:'prismatic',vals:{intervalMs:8000,durationMs:2500,max:5,radius:130,power:1,delayMs:350,blastRadius:75,range:750},description:'8초마다 2.5초간 {text=적 투사체를 최대 5개 막습니다}. 막은 투사체는 {text=각각 무작위 적에게 떨어져} {atk=100%} 피해를 줍니다.'},
  {id:'dogWalk',tree:'resolve',name:'강아지 산책',tier:'gold',vals:{intervalMs:2500,power:.5,rootMs:1000,range:420,radius:50,orbRange:500,orbCount:3},description:'2.5초마다 {text=강아지가 가까운 적에게 달려들어 그 주변에} {atk=50%} 피해를 주고 1초 동안 속박합니다. {text=멀리 있는 경험치 결정도 최대 3개까지 물어다 줍니다}.'},
  {id:'bowlingBall',tree:'titan',name:'볼링공 변신',tier:'transcendent',vals:{intervalMs:12000,durationMs:3000,power:1.25,push:1200,hitIntervalMs:500,stunMs:3000},description:'12초마다 3초 동안 {text=쇠공으로 변신합니다}. {text=부딪힌 적을 밀쳐내며} {atk=125%} 피해를 주고 3초 동안 기절시킵니다(적마다 0.5초에 한 번).'},
  {id:'vendingMachine',tree:'resolve',name:'자판기 소환',tier:'gold',vals:{intervalMs:25000,heal:.15,shield:.15,shieldMs:5000,invulnMs:2000,spawnDist:220,durationMs:20000},description:'25초마다 근처에 {text=자판기가 나타나 캔을 떨어뜨립니다}. 캔을 주우면 {hp=15%} 회복, 5초 동안 {shield=15%}, 2초 무적 중 {text=하나를 얻습니다}.'},
  {id:'ghostFleet',tree:'storm',name:'유령 선단',tier:'prismatic',vals:{intervalMs:15000,power:2.5,lanes:3,spacing:110,len:1400,width:85,delayMs:700,speed:1800},description:'15초마다 {text=유령 해적선 세 척이 화면을 가로지르며} 닿는 적마다 {atk=250%} 피해를 한 번 줍니다.'},
  {id:'bombCourier',tree:'titan',name:'폭탄 배달부',tier:'prismatic',vals:{intervalMs:5000,power:2,radius:140,contactRadius:32,range:750,speed:420},description:'5초마다 {text=폭탄 골렘이 가장 강한 적을 쫓습니다}. 몸체가 적과 닿으면 폭발해 주변에 {atk=200%} 피해를 줍니다.'},
  {id:'scarecrowParty',tree:'resolve',name:'허수아비 파티',tier:'prismatic',vals:{durationMs:1500,radius:260,cooldownMs:3000,max:2},description:'스킬을 쓰면 {text=주변 일반 적을 유인하는 허수아비가 1.5초 동안 나타납니다}(최대 2개, 적마다 3초에 한 번).'},
  {id:'hornetNest',tree:'storm',name:'벌집 건드리기',tier:'transcendent',vals:{durationMs:4000,everyMs:500,power:.5,radius:90,intervalMs:4000,speed:360},description:'공격하거나({cd=4}) 피해를 받으면 {text=벌떼가 4초 동안 적을 쫓아가며} 0.5초마다 {atk=50%} 피해를 줍니다.'},
  {id:'giantCactus',tree:'titan',name:'거대 선인장',tier:'prismatic',vals:{intervalMs:10000,durationMs:8000,power:.75,bleed:.15,bleedMs:3000,rehitMs:2000,radius:95,push:700,max:2,everyMs:250},description:'10초마다 {text=발밑에 8초간 선인장이 자랍니다}. 닿은 적에게 {atk=75%} 피해를 주고 밀쳐내며 3초간 매초 {atk=15%} {text=출혈을 일으킵니다}(적마다 2초).'},
  {id:'wispEscort',tree:'storm',name:'도깨비불 호위',tier:'prismatic',vals:{count:5,regenMs:2000,range:360,power:1.25,speed:680,flightMs:900,radius:14,fireMs:250,burn:.15},description:'내 주위를 {text=도깨비불 5개가 돌며}, 적이 가까이 오면 {text=하나씩 날아가} {atk=125%} 피해를 주고 3초 동안 매초 {atk=15%} 화상을 겁니다(2초마다 1개 재생).'},
  {id:'dragonBreath',tree:'titan',name:'드래곤 브레스',tier:'prismatic',vals:{intervalMs:4000,power:2,len:360,spreadDeg:70,extendMs:160},description:'4초마다 {text=이동 방향으로 화염 브레스를 뿜어} 닿는 적에게 {atk=200%} 피해를 줍니다. 멈춰 있으면 가까운 적을 향합니다.'},
  {id:'magicalGirl',tree:'resolve',name:'마법소녀 변신',tier:'prismatic',vals:{hpBelow:.3,durationMs:5000,everyMs:1000,count:6,power:.3,maxHitsPerEnemy:2,intervalMs:60000,range:420,speed:620,radius:18},description:'{text=체력 30% 이하가 되면} 5초간 무적이 되고 매초 {atk=30%} {text=하트 6개를 날립니다}(적마다 한 번에 최대 2개, 60초마다).'},
  {id:'iceSlide',tree:'storm',name:'투명 미끄럼틀',tier:'prismatic',vals:{durationMs:3000,stunMs:1000,cooldownMs:4000,radius:50,spacing:65,push:550,maxZones:12,everyMs:200},description:'{text=이동 경로에 3초 동안 얼음 미끄럼틀이 남습니다}. 밟은 적은 {text=옆으로 미끄러지며} 1초 동안 기절합니다(적마다 4초에 한 번).'},
  {id:'ufoAbduct',tree:'storm',name:'UFO 납치',tier:'gold',vals:{intervalMs:15000,targets:3,range:700,delayMs:400,radius:55},description:'15초마다 UFO가 나타나 {text=화면 안 일반 적 최대 3마리를 빨아올려 즉시 처치합니다}.'},
  {id:'anvilDrop',needsStatus:['stun'],tree:'titan',name:'모루 낙하',tier:'prismatic',vals:{delayMs:500,power:2,radius:85,cooldownMs:3000},description:'{text=기절하거나 속박된 적의 머리 위로 0.5초 뒤 모루가 떨어져} {atk=200%} 피해를 줍니다(적마다 3초에 한 번).'},
  {id:'snowmanRoll',needsStatus:['slow'],tree:'storm',name:'눈사람 만들기',tier:'gold',vals:{hits:3,durationMs:3000,power:1,push:900,cooldownMs:5000,rollSpeed:360},description:'빙결·둔화된 일반 적을 3번 때리면 {text=눈사람으로 변해 3초간 굴러갑니다}. 다른 적과 부딪히면 {text=둘 다} {atk=100%} 피해를 받습니다(같은 적에 한 번).'},
  {id:'wormMarch',tree:'titan',name:'지렁이 대행진',tier:'prismatic',vals:{intervalMs:3000,delayMs:2000,power:1.25,radius:120},description:'3초마다 {text=내가 지나간 자리에 2초 뒤 거대한 지렁이가 튀어나와} 주변 적에게 {atk=125%} 피해를 줍니다.'},
  {id:'treasureMap',tree:'resolve',name:'해적의 보물지도',tier:'gold',vals:{intervalMs:30000,durationMs:20000,holdMs:1000,xpShare:.15,heal:.15,radius:65,spawnDist:380},description:'30초마다 근처에 X 표시가 나타납니다. {text=그 위에 1초 동안 서 있으면} 다음 레벨까지 필요한 {text=경험치의 15%를 얻고} {hp=15%}를 회복합니다.'},
  {id:'critJackpot',tree:'lance',name:'크리티컬 잭팟',tier:'prismatic',vals:{allChance:.25,chance:.05,damage:5,coins:3,coinXp:5},description:'치명타 확률이 {crit=25%} 높아집니다. {crit} 발동 시 {text=5% 확률로 잭팟이 터져} {damage=5배} 피해를 주고 {text=경험치 결정 3개가 떨어집니다}.'},
  {id:'diceSword',tree:'storm',name:'주사위 검술',tier:'transcendent',vals:{intervalMs:3000,min:1,max:6,power:.33,durationMs:3000,scale:.8,orbit:130},description:'3초마다 {text=주사위를 굴려 나온 눈(1~6)만큼 3초 동안 추가 검을 얻습니다}. 추가 검마다 {atk=33%} 피해를 줍니다.'},
  {id:'allIn',tree:'resolve',name:'올인',tier:'transcendent',vals:{hpScale:.1,shieldShare:.9,idleMs:4000,regen:.05,damage:1.5},description:'{text=최대 체력이 10%}로 줄고 줄어든 만큼 보호막을 얻습니다. 4초간 맞지 않으면 보호막이 원래 최대 체력의 5%씩 매초 재생됩니다. {text=보호막이 있으면} {damage=1.5배} 피해를 줍니다.'},
  {id:'xpGamble',tree:'skill',name:'경험치 도박',tier:'silver',vals:{chance:.5,high:2,low:.5},description:'경험치를 얻을 때마다 {text=50% 확률로 2배, 그 외에는 0.5배}를 얻습니다. 행운은 2배 확률을 높입니다.'},
  {id:'allOrNothing',tree:'storm',name:'100% 또는 0%',tier:'transcendent',vals:{chance:.5,high:2.75,lowDamage:1},description:'검이 적중할 때마다 50% 확률로 {sword=2.75배} 피해를 주거나, {text=50% 확률로 피해가 1만 들어갑니다}.'},
  {id:'critInversion',tree:'lance',name:'치명타 역전',tier:'transcendent',vals:{bonusCritDamage:.5,penaltyPerPct:.02,minCritDamage:1},description:'치명타 확률이 {crit=100%}로 고정되고 치명타 피해가 {critDmg=+50%} 늘지만, 다른 증강으로 얻은 {crit} 확률 1%마다 치명타 피해가 {critDmg=-2%} 줄어듭니다(최소 1배).'},
  {id:'damagePiggyBank',tree:'titan',name:'피해량 저금통',tier:'prismatic',vals:{intervalMs:10000,share:.15,radius:260,cap:8},description:'{text=적에게 준 피해의 15%를 모아 두었다가 10초마다 내 주변에 터뜨립니다}(최대 {atk=800%}). 이 폭발 피해는 {text=다시 모이지 않습니다}.'},
  {id:'randomAugmentTrial',tree:'skill',name:'무작위 증강 체험',tier:'prismatic',vals:{intervalMs:20000,durationMs:5000},description:'20초마다 {text=보유하지 않은 무작위 전투 초월 증강 1개의 효과를 5초 동안 빌려 씁니다}.'},
  {id:'skillRoulette',tree:'skill',name:'스킬 룰렛',tier:'transcendent',vals:{intervalMs:10000,count:2},description:'10초마다 {text=보유하지 않은 무작위 스킬 2개를 즉시 시전합니다}.'},
  {id:'oneShotDuel',tree:'lance',name:'한 방 승부',tier:'transcendent',vals:{wards:3,regenMs:30000,hpScale:.15},description:'{text=최대 체력이 15%}로 줄지만 {text=검이 보스 외 적에게 현재 체력 이상의 피해}를 줍니다. 공격을 한 번씩 막는 방어막 3개를 얻습니다(30초마다 1개 재생).'},
  {id:'bossRush',tree:'skill',name:'보스 러시',tier:'transcendent',vals:{capScale:.5,intervalMs:60000,maxSpawns:4,crystals:5,xp:30},description:'{text=일반 적의 최대 수가 절반으로 줄고}, 60초마다 정예 미니 보스가 나타납니다(최대 4마리). {text=처치하면} 경험치 결정 5개와 골드 이상 증강 선택권 1회를 얻습니다.'},
  {id:'bloodAltar',tree:'titan',name:'피의 제단',tier:'transcendent',vals:{drain:.02,intervalMs:1000,damage:1.5,killHeal:.015},description:'{text=매초 최대 체력의 2%를 소모}해 {damage=1.5배} 피해를 줍니다. 이 효과로 {text=체력이 1 아래로 줄지 않으며}, 적을 처치하면 {hp=1.5%}를 회복합니다.'},
  {id:'collectorDream',tree:'skill',name:'수집가의 꿈',tier:'transcendent',vals:{damagePer:.015,spinPer:.015,movePer:.01,max:20},description:'{text=선택지에서 건너뛴 증강 종류마다} 주는 피해와 검 회전이 1.5%, 이동 속도가 1% 늘어납니다({text=최대 20종}).'},
  {id:'rapierForm',tree:'lance',name:'레이피어 변환',tier:'silver',vals:{widthCut:.3,length:.15,chance:.05},description:'{text=검 폭이 30% 줄어드는 대신} 검이 {len=15%} 길어지고 검 치명타 확률이 {swordCrit=5%} 높아집니다.'},
  {id:'whipBlade',tree:'lance',name:'채찍 검',tier:'gold',vals:{minDeg:60,durationMs:800,length:.2,tipDamage:.15},description:'{text=이동 방향을 60도 이상 꺾으면} 0.8초 동안 검이 {len=20%} 길어지고 {text=검 끝 피해가} {sword=15%} 늘어납니다.'},
  {id:'nunchuckSpin',tree:'storm',name:'쌍절곤 회전',tier:'gold',vals:{power:.2,speedScale:2,scale:.5},description:'검 끝에 {text=작은 바깥 마디 검이 연결되어 본체보다 2배 빠르게 따로 돌며} {atk=20%} 피해를 줍니다.'},
  {id:'fanSpread',tree:'storm',name:'부채꼴 산개',tier:'prismatic',needsAugment:['doubleEdge','extraBlade','bladeStorm','guardians','rainbowKing','vitalSplit','crossHolyBlades','xW01','nebula','kingsMarch','reverseTwin','endlessScabbard','diceSword','allSwords','bladeCloneBug','chaosBlade','turretSwordMerge','rpsSword'],orKit:['twinBlade'],vals:{spreadDeg:30,maxArcDeg:180,hitMult:1.3,maxHitMult:3},description:'회전 검이 두 자루 이상이면 부채꼴로 모입니다. 한 바퀴 안에 같은 적을 서로 다른 검으로 연달아 벨 때마다 검 피해가 {sword=1.3배}씩 늘어납니다(최대 3배).'},
  {id:'shurikenForm',tree:'storm',name:'수리검 화신',tier:'prismatic',needsAugment:['extraBlade','bladeStorm'],vals:{rehitMs:250,power:0.4,selfSpin:16},description:'{text=추가 검이 빠르게 자전하는 수리검으로 바뀌어}, 닿은 적에게 0.25초마다 {atk=40%} 피해를 줍니다.'},
  {id:'crossHolyBlades',tree:'titan',name:'십자가 성검',tier:'prismatic',vals:{count:4,scale:.5,power:.25,orbit:130},description:'내 주위를 기본 {len=0.5배} {text=빛의 검 4자루}가 함께 돌며 각각 {atk=25%} 피해를 줍니다.'},
  {id:'pendulumArc',tree:'storm',name:'시계추 진자',tier:'gold',vals:{arcDeg:180,speed:1.25},description:'검이 {text=이동 방향 앞 180도를} {spin=1.25배}로 왕복합니다.'},
  {id:'spiralDrill',tree:'lance',name:'나선 드릴',tier:'transcendent',vals:{rehitMs:150,power:.18,minStraightMs:300,maxTurnCos:.94},description:'앞으로 {text=곧게 달리는 동안 검이 앞쪽에 고정되어 드릴처럼 돌며}, 닿은 적에게 0.15초마다 {atk=18%} 피해를 줍니다.'},
  {id:'elasticHinge',tree:'storm',name:'변칙 공명',tier:'gold',vals:{spin:.35,durationMs:3000},description:'{text=검이 변칙 개체에 닿으면} 3초 동안 검이 {spin=35%} 빨리 돕니다.'},
  {id:'scissorCut',tree:'lance',name:'가위질',tier:'prismatic',needsAugment:['extraBlade','bladeStorm'],vals:{damage:2,windowMs:600,cooldownMs:1000},description:'{text=검의 절반이 반대로 돕니다}. 0.6초 안에 {text=반대 방향으로 도는 서로 다른 두 검으로} 같은 적을 맞히면 {atk=200%} 추가 피해를 줍니다(적마다 1초).'},
  {id:'metronomeBlade',tree:'storm',name:'메트로놈',tier:'gold',vals:{stepMs:500,stepDeg:90,power:.55},description:'검이 {text=0.5초마다 90도씩 끊어 돌며}, 적에게 닿으면 두 번 베어 {text=각각} {sword=55%} 피해를 줍니다.'},
  {id:'auraFishingLine',tree:'lance',name:'검기 낚시줄',tier:'gold',needsAugment:['extraBlade','bladeStorm'],vals:{pull:220,cooldownMs:1500,width:28},description:'본체 검과 추가 검 사이에 빛의 실이 이어져, 실에 스친 일반 적을 실 쪽으로 끌어당깁니다(적마다 1.5초에 한 번).'},
  {id:'magnetTip',tree:'resolve',name:'자석 칼끝',tier:'silver',vals:{radius:55,intervalMs:1200},description:'{text=검 끝 부근을 지나는 적 투사체를} {text=1.2초마다 1개씩 지워 줍니다}.'},
  {id:'halfGreatsword',tree:'titan',name:'반토막 대검',tier:'gold',vals:{length:.5,damage:1.5,knockback:2},description:'검이 {len=0.5배}로 짧아지는 대신 {sword=1.5배} 피해를 주고 {text=2배 멀리 밀쳐냅니다}.'},
  {id:'antennaBlade',tree:'titan',name:'확장식 안테나 검',tier:'silver',vals:{length:.05,max:.15,resetMs:2000},description:'{text=적을 연속으로 맞힐 때마다} 검이 {len=5%} 길어집니다(최대 15%). 2초 동안 적을 {text=맞히지 못하면 원래대로 돌아갑니다}.'},
  {id:'glassSword',tree:'titan',name:'유리 검',tier:'prismatic',vals:{damage:.4,hits:50,breakMs:1000,power:1.5,radius:320,reformMs:2000,reform:.3},description:'검 피해가 {sword=40%} 늘어납니다. {text=검이 50번 맞힐 때마다 부서져} 주변에 {atk=150%} 피해를 줍니다. {text=1초 뒤 돌아오고} 2초간 검 피해가 {sword=30%} 더 늘어납니다.'},
  {id:'rainbowPrismBlade',tree:'storm',name:'무지개 프리즘 검',tier:'prismatic',vals:{burn:.15,bleed:.15,dotMs:2000,slow:.75,slowMs:1000,shock:.25,push:750,heal:.005,enemyCdMs:1500,healCdMs:2000},description:'검에 맞히면 {text=칼날 색에 따라} 효과가 발동합니다({text=적마다 1.5초}).\n{detail=치명타|검 공격이 {text=확정 치명타}로 적중합니다.} · {detail=화상·출혈|색에 따라 화상이나 출혈을 걸어 {text=2초간 매초 공격력의 15% 피해}를 줍니다.} · {detail=둔화·감전|색에 따라 {text=1초간 25%} 느려지게 하거나 공격력의 25% 감전 피해를 줍니다.} · {detail=밀치기·회복|색에 따라 적을 밀쳐내거나 {text=최대 체력의 0.5%}를 회복합니다. {text=회복은 2초에 한 번} 발동합니다.}'},
  {id:'shadowCloneBlade',tree:'storm',name:'그림자 분신 검',tier:'gold',vals:{durationMs:3000,power:.25,max:2},description:'{text=스킬을 쓰면 검의 그림자가 그 자리에 남아} 3초 동안 돌며 {atk=25%} 피해를 줍니다(최대 2개).'},
  {id:'rearGuardWings',tree:'resolve',name:'후방 방어 날개',tier:'silver',vals:{power:.3,rehitMs:1200,spreadDeg:35,scale:.75,minSpeed:20},description:'{text=이동하는 동안 등 뒤 양옆으로 날개 검 2자루가 펼쳐져} 뒤따라오는 적에게 {atk=30%} 피해를 줍니다(적마다 1.2초에 한 번).'},
  {id:'angleLockSpin',tree:'storm',name:'회전 각도 고정',tier:'gold',vals:{stillSpeed:20,maxTurns:3,burstSpeed:3},description:'{text=가만히 있으면} 검도 멈추고 회전력을 모읍니다(최대 3바퀴). {text=다시 움직이면} 모아 둔 바퀴를 3배 빠르게 돕니다.'},
  {id:'moonBlade',tree:'storm',name:'달의 검',tier:'prismatic',vals:{intervalMs:8000,durationMs:2000,everyMs:250,power:.3,radius:200},description:'8초마다 2초 동안 {text=검이 보름달처럼 원형으로 펼쳐져} 주변 적에게 0.25초마다 {atk=30%} 피해를 줍니다.'},
  {id:'shotAbsorbBlade',tree:'titan',name:'투사체 흡수 검',tier:'silver',needsAugment:['parry','reflexSplit','eraserSword'],vals:{length:.025,max:5,durationMs:2000},description:'검으로 {text=적 투사체를 쳐내거나 지울 때마다} 2초 동안 검이 {len=2.5%} 길어집니다(최대 12.5%).'},
  {id:'trinityBlades',tree:'titan',name:'삼위일체 검',tier:'prismatic',vals:{minExtra:2,everyMs:5000,windupMs:400,reachScale:2.6,power:1,stunMs:1000},description:'{text=추가 검이 2자루 이상이면} 5초마다 {text=세 검이 내게서 멀리 뻗어 큰 정삼각형을 이룹니다}. 삼각형 안의 적은 {atk=100%} 피해를 받고 {text=1초간 기절합니다}.'},
  {id:'constellationLink',tree:'storm',name:'별자리 연결',tier:'prismatic',vals:{minExtra:3,everyMs:400,power:.2,width:32},description:'추가 검이 3자루 이상이면 {text=검과 검 사이에 빛의 선이 이어져}, 닿은 적에게 0.4초마다 {atk=20%} 피해를 줍니다.'},
  {id:'suicideSatellite',tree:'titan',name:'자폭 위성',tier:'gold',needsAugment:['extraBlade','bladeStorm'],vals:{intervalMs:8000,regenMs:4000,power:2,radius:140,range:700,speed:720},description:'8초마다 {text=추가 검 1자루가 가장 강한 적에게 날아가 자폭해} 주변에 {atk=200%} 피해를 주고, 4초 뒤 다시 생깁니다.'},
  {id:'shieldSatellite',tree:'resolve',name:'방패 위성',tier:'gold',needsAugment:['extraBlade','bladeStorm'],vals:{cooldownMs:800},description:'{text=추가 검 1자루가 방패로 바뀌어} 닿는 적 투사체를 막아 지웁니다(0.8초마다).'},
  {id:'accelSatellite',tree:'storm',name:'가속 위성',tier:'prismatic',needsAugment:['extraBlade','bladeStorm'],vals:{durationMs:500,spin:.3,overlapDeg:12},description:'검의 절반이 번갈아 반대 방향으로 돌며, {text=서로 반대로 도는 검이 겹칠 때마다} 0.5초 동안 검이 {spin=30%} 빨리 돕니다.'},
  {id:'reverseEdgeBlade',tree:'titan',name:'역날 검',tier:'silver',vals:{innerScale:1.5,outerScale:.85},description:'{text=검의 안쪽 절반으로 맞힌 적에게는} {sword=1.5배}, {text=바깥쪽 절반으로 맞힌 적에게는} {sword=0.85배} 피해를 줍니다.'},
  {id:'reverseOrbit',tree:'storm',name:'반전 궤도',tier:'silver',vals:{intervalMs:3000,power:.3,radius:170},description:'3초마다 {text=검 회전 방향이 바뀌며 주변에 충격파가 터져} {atk=30%} 피해를 줍니다.'},
  {id:'infiniteThrust',tree:'lance',name:'사거리 무한 찌르기',tier:'prismatic',vals:{intervalMs:6000,power:1.5,len:1600,width:52,extendMs:120,retractMs:230},description:'6초마다 {text=가장 가까운 적 방향으로 검이 화면 끝까지 뻗어} 닿은 적에게 {atk=150%} 피해를 줍니다.'},
  {id:'bloodSword',tree:'titan',name:'혈검',tier:'silver',vals:{length:.25,bleed:.13,bleedMs:2000},description:'{text=피해를 받으면 다음 한 바퀴 동안} 검이 {len=25%} 길어지고, {text=그 바퀴에 맞은 적은} 2초 동안 매초 {atk=13%} 출혈 피해를 받습니다.'},
  {id:'contactCounterBlade',tree:'resolve',name:'충돌 반사 검',tier:'silver',vals:{hits:3,power:.25,gapMs:100,intervalMs:2000},description:'{text=적과 몸이 부딪히면 그 적을 빠르게 3번 베어} 타격마다 {atk=25%} 피해를 줍니다(2초마다).'},
  {id:'windupClockBlade',tree:'storm',name:'기계식 태엽 검',tier:'silver',vals:{intervalMs:15000,fastMs:5000,slowMs:3000,fastSpin:.5,slowCut:.3},description:'15초마다 5초 동안 검이 {spin=50%} {text=빨리 돌고}, {text=그 뒤 3초 동안은} {spin=-30%} 느려집니다.'},
  {id:'magneticSword',tree:'titan',name:'자성 검',tier:'gold',vals:{durationMs:2000,targets:2,radius:220,pull:140,cooldownMs:3000},description:'{text=검에 맞은 적은 2초 동안 자성을 띠어} 주변 일반 적 최대 2명을 끌어당깁니다(적마다 3초에 한 번).'},
  {id:'sonicSword',tree:'storm',name:'음향 검',tier:'silver',vals:{turns:5,power:.5,radius:240},description:'{text=검이 5바퀴를 돌 때마다 파열음이 터져} 주변 적에게 {atk=50%} 피해를 줍니다.'},
  {id:'spinBoomerang',tree:'storm',name:'회전 부메랑',tier:'gold',vals:{turns:4,power:.75,range:340,width:70,flightMs:900},description:'{text=검이 4바퀴를 돌 때마다 부메랑 검기가 앞쪽으로 날아갔다 돌아오며} 경로의 적에게 {atk=75%} 피해를 줍니다.'},
  {id:'lightspeedSlash',tree:'storm',name:'빛의 속도로 베기',tier:'prismatic',vals:{intervalMs:6000,ticks:5,everyMs:80,power:.3,radius:185},description:'6초마다 {text=주변을 순식간에 5번 베어} 타격마다 {atk=30%} 피해를 줍니다.'},
  {id:'bladeResonance',tree:'storm',name:'검의 공명',tier:'prismatic',needsAugment:['doubleEdge','extraBlade','bladeStorm','guardians'],vals:{windowMs:600,power:.75,radius:140,cooldownMs:1200},description:'{text=서로 다른 검 2자루가 0.6초 안에 같은 적을 맞히면 공명 폭발이 일어나} 주변에 {atk=75%} 피해를 줍니다(적마다 1.2초에 한 번).'},
  {id:'legendarySword',tree:'titan',name:'전설의 검',tier:'transcendent',vals:{kills:250,lengthScale:2,damage:1.5},description:'이 증강을 고른 뒤 {text=적을 250명 처치하면 검이 성검으로 진화해} 검이 {len=2배} 길어지고 검 피해가 {sword=1.5배}로 늘어납니다.'},
  {id:'bladeEdgeConvert',tree:'titan',name:'응축된 칼날',tier:'prismatic',needsAugment:['length','rapierForm','bladeHone','halfGreatsword','colossus','titanForm','disarm','invisibleGiantBlade','screenSword'],vals:{ratio:1},description:'검이 길어지지 않는 대신 {text=늘어날 길이 비율만큼 검 피해가 늘어납니다}.'},
  {id:'shotTreason',tree:'resolve',name:'투사체 배신',tier:'silver',vals:{chance:.15,power:.5,speed:520,flightMs:1200},description:'{text=적이 투사체를 쏠 때 15% 확률로 아군 투사체로 바뀌어} 쏜 적이나 주변 적에게 날아가 {atk=50%} 피해를 줍니다.'},
  {id:'decoyBackfire',tree:'lance',name:'분신 역이용',tier:'silver',vals:{hpShare:.05,cooldownMs:4000},description:'분신을 만드는 적의 가짜 분신을 맞히면 본체로 선이 이어지며 본체가 최대 {hp=5%} 피해를 받습니다(본체마다 4초에 한 번).'},
  {id:'healerSteal',tree:'resolve',name:'치유사 훔치기',tier:'silver',vals:{durationMs:2000,share:.5,cap:.06},description:'적 치유사를 때리면 2초 동안 그 치유사가 아군을 회복시키지 못하고, 대신 회복량의 50%만큼 내 {hp}을 회복합니다(2초에 최대 {hp=6%}까지).'},
  {id:'shieldBreaker',tree:'lance',name:'방패 뚫기',tier:'silver',vals:{hits:5,durationMs:5000,damage:.15},description:'방패나 등껍질에 막힌 공격이 5번 쌓이면 방어가 부서져, 5초 동안 그 적은 공격을 막지 못하고 받는 피해가 {def=+15%} 늘어납니다.'},
  {id:'summonerSilence',tree:'lance',name:'소환사 침묵',tier:'silver',vals:{power:.75,cooldownMs:3000},description:'소환을 준비하는 적을 검으로 맞히면 소환을 취소하고 {atk=75%} 피해를 추가로 줍니다(적마다 3초에 한 번).'},
  {id:'centipedeCut',tree:'lance',name:'지네 마디 절단',tier:'silver',vals:{stunMs:1000,cooldownMs:4000},description:'지네형 적의 마디를 때리면 1초 동안 멈춥니다(지네마다 4초에 한 번).'},
  {id:'pullStake',tree:'titan',name:'말뚝 뽑기',tier:'silver',vals:{power:1},description:'적이 세운 말뚝, 포탑, 기둥, 공명종을 부수면 그것을 세운 적에게 {atk=100%} 피해를 줍니다.'},
  {id:'enemyClash',tree:'titan',name:'적 충돌 피해',tier:'gold',vals:{durationMs:500,damage:.15,intervalMs:1500,minSpeed:60,slow:.5},description:'{text=밀쳐낸 적이 다른 적과 부딪히면} 둘이 0.5초 동안 붙어서 {slow=50%} 느려지고 받는 피해가 {def=+15%} 늘어납니다(적마다 1.5초).'},
  {id:'trapReversal',tree:'resolve',name:'함정 역이용',tier:'prismatic',vals:{immuneMs:1500,intervalMs:5000,rootMs:1000,enemyCdMs:3000},description:'{text=적의 덫이나 장판을 밟으면 1.5초간 적 장판 피해를 받지 않습니다}(5초마다). 적이 {text=자기편 장판을 밟으면} 1초간 속박됩니다(적마다 3초).'},
  {id:'bossStagger',tree:'lance',name:'보스 무력화',tier:'gold',vals:{count:5,durationMs:2000,damage:.4,cooldownMs:8000},description:'{text=보스에게 상태 이상을 5번 걸면} 보스가 2초 동안 {text=무력화되고} 받는 피해가 {def=40%} 늘어납니다(보스마다 8초에 한 번).'},
  {id:'bewildered',tree:'resolve',name:'어리둥절',tier:'silver',needsMove:true,vals:{durationMs:1000,radius:240,intervalMs:3000},description:'이동 기술을 쓰면 {text=출발한 자리 주변의 일반 적을 1초 동안 속박합니다}(3초마다).'},
  {id:'chargeBait',tree:'resolve',name:'돌진 유도',tier:'silver',vals:{grazeRadius:75,slideMs:1200,cooldownMs:5000,slideSpeed:380},description:'{text=돌진 중인 적을 아슬아슬하게 피하면} 그 적이 1.2초 동안 멈추지 못하고 미끄러집니다(적마다 5초에 한 번).'},
  {id:'mineDefuser',tree:'resolve',name:'지뢰 해체반',tier:'silver',vals:{power:.75,radius:90,durationMs:8000,intervalMs:500},description:'{text=검으로 적의 공격용 원형 장판을 치면} 지우고 그 자리에 8초 동안 아군 지뢰를 설치합니다. {text=일반·정예 적이 밟으면} 폭발해 주변에 {atk=75%} 피해를 줍니다(기본 0.5초마다 설치).'},
  {id:'enrageReversal',tree:'titan',name:'광폭화 역전',tier:'gold',vals:{damage:1.6,movement:1.2,hpBelow:.5},description:'보스의 {hp}이 50% 이하이거나 {text=광폭화한 동안} 주는 피해가 {damage=1.6배}로 늘고 {speed=1.2배} 빨라집니다.'},
  {id:'overloadReact',needsStatus:['burn','lightning'],tree:'storm',name:'과부하',tier:'gold',vals:{power:.6,radius:160,push:700,cooldownMs:1500},description:'{text=불타는 적에게 번개 피해를 주면 폭발이 일어나} 주변 적을 밀쳐내고 {atk=60%} 피해를 줍니다(적마다 1.5초에 한 번).'},
  {id:'meltReact',needsStatus:['slow','burn'],tree:'storm',name:'융해',tier:'gold',vals:{power:.75,radius:150,cooldownMs:2000},description:'{text=얼어붙거나 느려진 적에게 화상 피해를 주면 증기 폭발이 일어나} 주변에 {atk=75%} 피해를 줍니다(적마다 2초에 한 번).'},
  {id:'superconductReact',needsStatus:['slow','lightning'],tree:'storm',name:'초전도',tier:'gold',vals:{durationMs:3000,damage:.125},description:'{text=느려진 적에게 번개 피해를 주면 3초 동안 그 적이 받는 피해가} {def=12.5%} 늘어납니다.'},
  {id:'triElementBlast',needsStatus:['burn','bleed','slow'],tree:'storm',name:'삼원소 대폭발',tier:'prismatic',vals:{power:2,radius:200,cooldownMs:5000},description:'{text=한 적에게 화상, 출혈, 둔화가 동시에 걸리면 원소 대폭발이 일어나} 주변에 {atk=200%} 피해를 줍니다(적마다 5초에 한 번).'},
  {id:'staticCharge',tree:'storm',name:'정전기 축적',tier:'gold',vals:{dist:1700,targets:3,power:.6,range:420},description:'{text=일정 거리를 이동할 때마다 가까운 적 최대 3명에게 번개를 쏴} {atk=60%} 피해를 줍니다.'},
  {id:'currentLink',needsStatus:['lightning'],tree:'storm',name:'전류 고리',tier:'silver',vals:{shockMs:3000,linkRange:260,everyMs:500,power:.2,width:36,maxLinks:4},description:'{text=번개 피해를 받은 적 두 명이 가까이 있으면 3초 동안 둘 사이에 전류가 이어져}, 닿은 적에게 0.5초마다 {atk=20%} 피해를 줍니다.'},
  {id:'absoluteZero',needsStatus:['slow'],tree:'storm',name:'절대 영도',tier:'prismatic',vals:{slowThreshold:.5,rootMs:2000,damage:1.15,cooldownMs:7000},description:'{text=둔화된 적이 다시 둔화되거나 이동 속도가 절반 이하로 줄면} {text=2초간 얼고} {def=1.15배} 피해를 받습니다(적마다 7초).'},
  {id:'elementReverse',tree:'resolve',name:'역류하는 원소',tier:'gold',vals:{slow:.4,slowMs:2000,burn:.3,burnMs:3000,radius:280,intervalMs:5000},description:'둔화, 화상, 출혈, 중독에 걸리면 주변 적에게 2초간 {slow=60%} 둔화와 3초간 매초 {atk=30%} 화상 피해를 되돌려 줍니다(5초마다).'},
  {id:'powerZone',tree:'titan',name:'파워 존',tier:'silver',vals:{intervalMs:20000,durationMs:8000,damage:.25,radius:170,spawnDist:280},description:'20초마다 {text=근처에 8초 동안 붉은 장판이 생깁니다}. {text=장판 위에 서 있는 동안} 주는 피해가 {damage=25%} 늘어납니다.'},
  {id:'explosiveBarrel',tree:'titan',name:'자폭 배럴',tier:'gold',vals:{intervalMs:15000,power:1.5,radius:190,max:2,spawnDist:260,barrelRadius:28,durationMs:25000},description:'15초마다 {text=근처에 폭약통이 떨어집니다}(최대 2개). {text=검으로 치면 폭발해} 주변 적에게 {atk=150%} 피해를 줍니다.'},
  {id:'jumpPad',tree:'storm',name:'점프대',tier:'silver',vals:{intervalMs:20000,dist:360,power:.5,radius:150,max:1,padRadius:48,spawnDist:240,durationMs:20000},description:'20초마다 {text=근처에 도약 발판이 생깁니다}(최대 1개). {text=밟으면 이동 방향으로 멀리 도약해} 착지 지점 주변 적에게 {atk=50%} 피해를 줍니다.'},
  {id:'invulnBell',tree:'resolve',name:'무적의 종',tier:'gold',vals:{intervalMs:30000,invulnMs:2000,stunMs:1000,radius:260,max:1,bellRadius:28,spawnDist:260,durationMs:25000},description:'30초마다 근처에 {text=종이 나타납니다}(최대 1개). 검으로 치면 {text=2초 동안 무적이 되고} 주변 적이 1초 동안 기절합니다.'},
  {id:'campfire',tree:'resolve',name:'모닥불',tier:'gold',vals:{stillMs:2000,stillSpeed:20,heal:.01,burn:.2,burnMs:2000,radius:150,durationMs:8000,max:1},description:'{text=제자리에 2초 동안 서 있으면} 발밑에 8초짜리 모닥불을 피웁니다(최대 1개). 불 위에서는 {text=매초} {hp=1%}를 회복하고 주변 적을 2초 동안 불태워 매초 {atk=20%} 화상 피해를 줍니다.'},
  {id:'wallRebound',tree:'titan',name:'벽 반사 보너스',tier:'silver',vals:{nearWall:220,knockback:2,rootMs:1000,cooldownMs:3000,minSpeed:60},description:'{text=맵 경계 근처의 적에게는} 밀쳐내기가 2배로 적용되고, {text=벽에 부딪힌 적은} 1초 동안 움직이지 못합니다(적마다 3초에 한 번).'},
  {id:'allyStake',tree:'titan',name:'아군 말뚝',tier:'gold',vals:{intervalMs:15000,everyMs:2000,durationMs:20000,max:3,power:.3,radius:170,push:650},description:'15초마다 발밑에 말뚝을 박아 20초간 유지합니다(최대 3개). {text=2초마다 주변 적에게} {atk=30%} 피해를 주고 {text=밀쳐냅니다}.'},
  {id:'floorDrawing',tree:'storm',name:'바닥 그림',tier:'prismatic',vals:{windowMs:5000,minAgeMs:900,closeDist:65,minArea:15000,power:1.5,intervalMs:4000,maxRadius:340,targets:40},description:'5초 안에 이동 궤적으로 {text=닫힌 도형을 그리면} {text=몸 중심이 안에 들어온 적 최대 40명에게} {atk=150%} 피해를 줍니다(4초마다).'},
  {id:'shadowTrap',tree:'resolve',name:'그림자 덫',tier:'silver',vals:{intervalMs:5000,rootMs:1500,max:2,radius:65,durationMs:15000},description:'5초마다 발밑에 그림자 덫을 깝니다(최대 2개). 덫을 {text=처음 밟은 적은} {text=1.5초 동안 움직이지 못합니다}.'},
  {id:'mobileZone',tree:'storm',name:'이동식 장판',tier:'prismatic',vals:{durationCut:.3},description:'내가 만드는 지속 바닥 장판이 제자리에 머물지 않고 나를 따라다닙니다. 대신 장판의 지속시간이 30% 감소합니다.'},
  {id:'zoneDetonate',tree:'titan',name:'장판 폭파',tier:'silver',vals:{power:.5,enemyCdMs:800,minLifeMs:800},description:'내가 깐 지속 장판이 사라질 때 폭발해 위에 있는 적에게 {atk=50%} 피해를 줍니다(적마다 0.8초에 한 번).'},
  {id:'giantPad',tree:'titan',name:'거대화 패드',tier:'silver',vals:{intervalMs:20000,durationMs:5000,size:1.4,padRadius:50,spawnDist:260,padLifeMs:20000,max:1},description:'20초마다 근처에 노란 발판이 생깁니다(최대 1개). {text=밟으면 5초 동안} {text=몸과 검이 1.4배 커집니다}.'},
  {id:'zigzagRun',tree:'storm',name:'지그재그 달리기',tier:'silver',vals:{minDeg:60,durationMs:2000,damage:.05,maxStacks:4,stepMs:200,minMove:30},description:'{text=이동 방향을 60도 이상 꺾을 때마다} 2초 동안 주는 피해가 {damage=5%} 늘어납니다(최대 20%).'},
  {id:'circleMove',tree:'storm',name:'원형 무빙',tier:'silver',vals:{spin:.05,maxStacks:5,resetMs:3000,flipRad:.8},description:'같은 방향으로 {text=한 바퀴 돌 때마다} 검이 {spin=5%} 빨리 돕니다(최대 25%). 반대로 돌거나 3초간 {text=원을 그리지 않으면 초기화됩니다}.'},
  {id:'driftSpark',tree:'storm',name:'드리프트',tier:'gold',vals:{minDeg:90,power:.25,radius:150,intervalMs:900,stepMs:200,minMove:30},description:'이동 방향을 {text=90도 이상 급하게 꺾으면} 그 자리에 {text=불꽃이 튀어} 주변 적에게 {atk=25%} 피해를 줍니다(0.9초마다).'},
  {id:'orbitMove',tree:'storm',name:'회전 이동',tier:'silver',vals:{spin:.075,damage:.075,holdMs:800,minTurnRad:.8},description:'{text=시계 방향으로 원을 그리며 움직이면} 검이 {spin=7.5%} 빨리 돌고, {text=반시계 방향이면} 검 피해가 {sword=7.5%} 늘어납니다.'},
  {id:'tightrope',tree:'lance',name:'줄타기',tier:'silver',vals:{damage:.125,durationMs:3000,nearRange:130,intervalMs:1500},description:'{text=두 적 사이에서 움직이면} {text=3초 동안 주는 피해가} {damage=12.5%} 늘어납니다(1.5초마다, 지속시간 갱신).'},
  {id:'cloneSwap',tree:'lance',name:'분신 스왑',tier:'gold',needsAugment:['mirror','mirrorDash'],vals:{invulnMs:400,cooldownMs:3000},description:'분신이 남아 있는 동안 피해를 받으면 {text=그 피해를 무시하고 분신 자리로 이동하며} {text=0.4초 동안 무적이 됩니다}(3초마다).'},
  {id:'rootedTop',tree:'storm',name:'뿌리 내린 팽이',tier:'gold',needsAugment:'top',vals:{holdMs:1000,graceMs:1000,rangeScale:2,pull:90,everyMs:100},description:'\'팽이\' 강화가 최대인 상태로 1초 이상 머무르면 발밑에 회전 진이 생겨 주변 적을 검 끝 쪽으로 끌어당깁니다. 움직이기 시작해도 1초 동안은 팽이 강화가 줄어들지 않습니다.'},
  {id:'stepOffBlade',tree:'lance',name:'발 떼는 순간',tier:'silver',needsAugment:'runner',vals:{durationMs:600,damage:.3,intervalMs:3000,stillSpeed:20},description:'제자리에서 {text=움직이기 시작하면} {text=0.6초 동안} \'질주 칼날\'의 최대 {len} 보너스가 적용되고 검 피해가 {sword=30%} 늘어납니다(3초마다).'},
  {id:'markedRiposte',tree:'lance',name:'노려 둔 반격',tier:'gold',needsAugment:'riposte',vals:{damage:1.5,windowMs:1000},description:'\'반격\'이 발동한 뒤 {text=1초 안에 나를 때린 적을 검으로 맞히면} {sword=1.5배} 피해를 줍니다. {text=그 적을 처치하면} 반격의 대기시간이 초기화됩니다.'},
  {id:'holdBreath',tree:'lance',name:'길게 숨 참기',tier:'silver',needsAugment:'firstBeat',vals:{extraIntervalMs:2000,length:1.5,windowMs:3000},description:'\'첫 박자\' {text=준비 주기가 2초 늘어나는 대신}, 첫 박자 동안 검이 {len=1.5배} 길어지고 {text=피해 강화가 3초 동안 이어집니다}.'},
  {id:'satelliteThrow',tree:'storm',name:'위성 투창',tier:'gold',needsAugment:'extraBlade',vals:{power:.9,durationMs:1000,intervalMs:2000,range:520,speed:900,radius:42},description:'스킬을 쓰면 \'위성 검\' 1자루가 {text=가장 가까운 적에게 날아가} {atk=90%} 피해를 주고 {text=1초 뒤 돌아옵니다}(2초마다).'},
  {id:'brinkRoar',tree:'resolve',name:'벼랑 끝 포효',tier:'prismatic',needsAugment:'berserk',vals:{damageCut:.25,durationMs:2000,cooldownMs:8000,radius:260,push:900},description:'{text=체력이 60%, 30%, 15% 미만으로 내려갈 때} 주변 적을 밀쳐내고 2초간 피해를 {guard=25%} 방어합니다. {text=각 기준 이상으로 회복하면} 8초 뒤 다시 발동할 수 있습니다.'},
  {id:'phoenixFeather',tree:'resolve',name:'불사조의 깃털',tier:'prismatic',vals:{uses:2,heal:.25,invulnerableMs:1000},description:'죽을 피해를 받으면 {text=이 카드 외에 보유한 증강 중 무작위 1개를 잃고} {hp=25%}로 {text=살아나며} 1초 동안 무적이 됩니다(한 판에 최대 2회).'},
  {id:'delayedPain',tree:'resolve',name:'고통 지연',tier:'gold',vals:{share:.3,delayMs:4000},description:'받은 피해의 30%가 4초 뒤에 들어오며, 그 사이에 {text=적을 처치하면 남은 지연 피해가 사라집니다}.'},
  {id:'bloodSpellCast',tree:'resolve',name:'선혈의 시전',tier:'gold',vals:{hpCost:.15,cooldownMs:30000},description:'주문을 쓰면 현재 {hp=15%}를 소모해 그 주문의 {cd}을 즉시 초기화합니다(주문마다 30초에 한 번).'},
  {id:'riskyGamble',tree:'skill',name:'위험한 도박',tier:'prismatic',vals:{hpCost:.3,bonusPicks:1},description:'이 증강을 고르면 현재 {hp=30%}를 잃는 대신 즉시 {text=증강 선택권 1회를 추가로 얻습니다}.'},
  {id:'bloodCraver',tree:'resolve',name:'피의 갈망자',tier:'silver',vals:{idleMs:5000,drain:.01,maxDrain:.1,returnScale:1.5,intervalMs:1000},description:'5초 동안 적을 처치하지 못하면 매초 최대 {hp=1%}를 잃습니다(최대 10%, {hp} 1 미만으로 감소하지 않음). 다음 처치 시 잃은 {hp}의 1.5배를 회복합니다.'},
  {id:'hitAccel',tree:'storm',name:'피격 가속',tier:'silver',vals:{movement:.15,spin:.15,durationMs:2000},description:'{text=피해를 받으면 2초 동안} {speed=1.15배} 빨라지고 검이 {spin=15%} 빨리 돕니다.'},
  {id:'vitalSplit',tree:'titan',name:'피를 나눈 검',tier:'prismatic',vals:{hpScale:.5,blades:2,bleedChance:1/3,bleed:.2,bleedMs:2000},description:'최대 {hp=50%}로 줄어드는 대신 검이 2자루 늘어나고, 검에 맞은 적은 {text=1/3 확률로} 2초 동안 매초 {atk=20%} {text=출혈 피해를 받습니다}.'},
  {id:'shieldDump',tree:'resolve',name:'보호막 몰빵',tier:'transcendent',vals:{hpScale:.5,shieldShare:.25,intervalMs:5000,shieldMs:5000},description:'최대 {hp}이 {text=절반으로 줄어드는 대신}, {text=5초마다} 5초 동안 원래 최대 체력의 25%만큼 {shield}을 얻습니다.'},
  {id:'skillEchoMark',tree:'skill',name:'스킬 궤적 저장',tier:'prismatic',vals:{delayMs:5000,power:.3,max:4},description:'공격 스킬을 쓰면 시전한 자리에 표식이 남아 {text=5초 뒤 공격을 30% 위력으로 되풀이합니다}(최대 4개).'},
  {id:'spellSwapper',tree:'skill',name:'실시간 교체',tier:'gold',vals:{intervalMs:30000},description:'30초마다 {text=장착하지 않은 무작위 주문 1개가} {cd} {text=없이 발동합니다}.'},
  {id:'bossTransform',tree:'titan',name:'보스 변신',tier:'prismatic',vals:{intervalMs:20000,durationMs:8000,size:2,damage:1.6},description:'20초마다 {text=8초 동안 보스처럼 거대해져} 몸과 검의 길이·굵기가 2배가 되고 {text=주는 피해가} {damage=1.6배}로 늘어납니다.'},
  {id:'ringMiniGame',tree:'skill',name:'미니 게임',tier:'prismatic',vals:{intervalMs:25000,durationMs:5000,count:3,radius:52,spread:220},description:'25초마다 근처에 빛나는 고리 3개가 5초 동안 나타납니다. {text=모두 지나가면} 모든 스킬과 주문의 남은 {cd}이 {text=초기화됩니다}.'},
  {id:'enemyShrinker',tree:'titan',name:'적 축소기',tier:'prismatic',vals:{durationMs:6000,stepMs:1000,sizeStep:.1,damageStep:.05,maxStacks:5},description:'공격에 맞은 적은 6초간 매초 내 공격에 받는 피해가 {def=5%} 늘어납니다. 일반 적은 크기도 매초 10% 줄어듭니다(최대 5회). {text=최대치로 줄어든 일반 적과 부딪히면 즉시 처치합니다}.'},
  {id:'giantGem',tree:'resolve',name:'거대 보석',tier:'silver',vals:{kills:10,windowMs:2000,xpScale:2},description:'2초 안에 일반 적 10명을 처치하면 마지막 처치 위치에 그 적들이 준 경험치의 2배에 해당하는 거대 보석 1개가 추가로 떨어집니다.'},
  {id:'buffRoulette',tree:'skill',name:'랜덤 버프 룰렛',tier:'prismatic',vals:{intervalMs:10000,durationMs:5000,invulnMs:2500,spin:1.25,damage:.25,movement:1.25},description:'{text=10초마다 무작위 효과 하나}를 얻습니다. 검 회전 {spin=1.25배}, 주는 피해 {damage=25%}, {speed=1.25배}는 5초 동안, {text=무적은 2.5초 동안} 지속됩니다.'},
  {id:'miniMe',tree:'storm',name:'미니 나',tier:'prismatic',vals:{power:.4,scale:.4,offset:75},description:'내 옆을 따라다니는 {text=작은 분신이 항상 함께} 돌며 {atk=40%} 피해를 줍니다.'},
  {id:'shotConductor',tree:'lance',name:'투사체 지휘자',tier:'gold',vals:{cooldownMs:500,minTurnCos:.85},description:'이동 방향을 바꾸면 날아가던 내 투사체도 새 이동 방향으로 꺾입니다(투사체마다 0.5초에 한 번).'},
  {id:'invertedControls',tree:'skill',name:'거꾸로 조작',tier:'transcendent',vals:{damage:1.5,cooldownCut:.3},description:'{text=이동 방향이 상하좌우 반대로 뒤집히는 대신} 주는 모든 피해가 {damage=1.5배}로 늘어나고, 모든 스킬과 주문의 재사용 대기시간이 {cd=30%} 감소합니다.'},
  {id:'bloodLottery',tree:'resolve',name:'피의 복권',tier:'silver',vals:{chance:.015,heal:.5,invulnMs:3000,crystals:6,xp:20},description:'적을 처치할 때 {text=1.5% 확률로} {hp=50%}를 회복하고, {text=3초 동안 무적이 되며 경험치 결정 6개가 떨어집니다}.'},
  {id:'skillCopier',tree:'skill',name:'스킬 복사기',tier:'gold',vals:{intervalMs:15000,power:.5,offset:240},description:'15초마다 반대편 위치에서 {text=마지막으로 쓴 스킬이 50% 위력으로 한 번 더 발동합니다}.'},
  {id:'fateCoin',tree:'skill',name:'운명의 동전',tier:'gold',vals:{intervalMs:10000,durationMs:5000,damage:.25,shield:.1},description:'10초마다 동전을 던져 {text=앞면이면} 5초 동안 주는 피해가 {damage=25%} 늘고, {text=뒷면이면} 5초 동안 {shield=10%}를 얻습니다.'},
  {id:'goblinClub',tree:'titan',name:'도깨비 방망이',tier:'gold',vals:{knockback:2,stunMs:300,cooldownMs:2000},description:'검에 맞은 적이 {text=2배 멀리 밀려나고 0.3초 동안 기절합니다}(적마다 2초에 한 번).'},
  {id:'shadowLegion',tree:'titan',name:'그림자 군단',tier:'gold',vals:{intervalMs:30000,durationMs:5000,everyMs:1000,power:.4,radius:140,max:5,orbit:130},description:'{text=처치한 정예 수만큼}(최대 5마리) 30초마다 5초 동안 {text=영혼이 내 주위에 나타납니다}. 각 영혼이 소환 자리에 머물며 매초 {atk=40%} 범위 피해를 줍니다.'},
  {id:'catSpirit',tree:'lance',name:'고양이 소환',tier:'silver',vals:{intervalMs:3000,power:.3,bleed:.075,bleedMs:3000,radius:85},description:'3초마다 {text=검 끝에서 고양이 영혼}이 주변을 할퀴어 {atk=30%} 피해를 주고 3초 동안 매초 {atk=7.5%} {text=출혈 피해}를 줍니다.'},
  {id:'endlessTrail',tree:'storm',name:'무한 궤적',tier:'prismatic',vals:{durationMs:3000,power:.28,rehitMs:1000,radius:42,spacing:55,maxZones:18,everyMs:250},description:'{text=이동 경로에 3초 동안 잔상이 남아}, {text=잔상에 닿은 적에게} {atk=28%} 피해를 줍니다(적마다 1초에 한 번).'},
  {id:'chaosBlade',tree:'storm',name:'혼돈의 검',tier:'prismatic',vals:{intervalMs:5000,durationMs:3000,length:1.4,spin:1.35,twinPower:.5},description:'5초마다 3초 동안 {len=1.4배}, 추가 검 1자루({atk=50%}), {spin=1.35배}, 확정 {crit} 중 {text=하나를 무작위로 얻습니다}.'},
  {id:'energyDrink',tree:'storm',name:'에너지 드링크',tier:'silver',vals:{intervalMs:20000,durationMs:5000,movement:.25,spin:.25,spawnDist:220,lifeMs:20000},description:'20초마다 근처에 캔이 떨어집니다. {text=캔을 주우면 5초 동안} {speed=1.25배} 빨라지고 검이 {spin=25%} 빨리 돕니다.'},
  {id:'bluffGuard',tree:'resolve',name:'허세 방어',tier:'silver',vals:{chance:.2,shield:.06,shieldMs:3000,speed:.1,speedMs:1500},description:'피해를 받을 때 {text=20% 확률로 그 피해를 무시}하고 3초 동안 {shield=6%}를 얻습니다. {text=실패하면} 1.5초 동안 {speed=1.1배} 빨라집니다.'},
  {id:'scratchTicket',tree:'skill',name:'즉석 복권',tier:'silver',vals:{stoneChance:.7,stonePower:.3,stoneSpeed:620,stoneRange:460,stoneRadius:12,waveChance:.25,wavePower:.55,waveRadius:170,jackpotScale:3,intervalMs:2000},description:'{text=스킬을 쓰면} 복권 효과가 발동합니다({text=2초마다}).\n{detail=돌 70%|{text=가장 가까운 적}에게 {text=공격력의 30% 피해}를 주는 돌을 던집니다.} · {detail=충격파 25%|주변 적에게 {text=공격력의 55% 피해}를 주는 충격파를 일으킵니다.} · {detail=당첨 5%|방금 쓴 {text=스킬의 크기와 피해가 3배}가 됩니다.}'},
  {id:'doubleOrNothing',tree:'titan',name:'더블 오어 낫싱',tier:'gold',vals:{intervalMs:5000,winChance:.5,lengthStep:.2,damageStep:.2,maxWins:4,bustLength:.8,bustDamage:.8},description:'5초마다 50% 확률로 승리합니다. {text=연승당 검 길이와 검 피해가 20%씩} 늘어납니다(최대 4연승). {text=패배하면 연승이 끊기고} 5초간 검 길이와 검 피해가 0.8배로 줄어듭니다.'},
  {id:'slotMachine',tree:'skill',name:'슬롯머신',tier:'prismatic',vals:{casts:3,pairDamage:.25,pairDamageMs:4000,pairBoltTargets:4,pairBoltPower:.8,pairHeal:.06,tripleDamage:.6,tripleBlades:2,tripleDamageMs:5000,tripleBoltTargets:8,tripleBoltPower:1.8,tripleBoltStunMs:1000,tripleHeal:.15,tripleShield:.15,tripleShieldMs:5000,tripleInvulnMs:1500,boltRange:460},description:'{text=스킬을 3번} 쓰면 슬롯을 돌립니다. {text=같은 그림이 2개 또는 3개} 나오면 보상을 얻습니다.\n{detail=검|2개는 {text=4초간 주는 피해가 25%} 늘어납니다. 3개는 {text=5초간 주는 피해가 60%} 늘고 {text=검 2자루}를 얻습니다.} · {detail=번개|2개는 가까운 적 {text=최대 4명}에게 공격력의 80% 피해를 줍니다. 3개는 {text=최대 8명}에게 공격력의 180% 피해를 주고 {text=1초간 기절}시킵니다. {text=보스는 피해만} 받습니다.} · {detail=하트|2개는 {text=최대 체력의 6%}를 회복합니다. 3개는 {text=최대 체력의 15%를 회복}하고, {text=5초간} 최대 체력의 15%만큼 보호막을 얻고, {text=1.5초간 무적}이 됩니다.}'},
  {id:'goldenCoinFlip',tree:'skill',name:'황금 양면 동전',tier:'prismatic',vals:{intervalMs:8000,durationMs:5000,edgeChance:.1,damage:.35,spin:.2,shield:.15,damageCut:.2,edgeRefundMs:2000},description:'{text=8초마다} 동전을 던져 {text=5초간} 효과를 얻습니다.\n{detail=앞면|{text=주는 피해가 35%} 늘고 {text=검이 20% 빨리} 돕니다.} · {detail=뒷면|최대 체력의 15%만큼 {text=보호막}을 얻고 {text=받는 피해를 20% 방어}합니다.} · {detail=동전이 설 때 10%|{text=앞면과 뒷면 효과를 모두} 얻으며, 모든 스킬의 {text=남은 대기시간이 2초} 줄어듭니다.}'},
  {id:'cursedDice',tree:'titan',name:'저주받은 20면체',tier:'prismatic',vals:{intervalMs:6000,durationMs:6000,fumbleDamage:.75,fumbleMove:.85,lowLength:.15,lowMove:.1,highDamage:.25,highCrit:.1,nat20Damage:1.75,nat20InvulnMs:1500},description:'{text=6초마다} 주사위를 굴려 눈에 맞는 효과를 얻습니다.\n{detail=1|주는 {text=피해가 25% 줄고} 이동 속도가 {text=15% 느려집니다}.} · {detail=2~10|검이 {text=15% 길어지고} {text=이동 속도가 10%} 빨라집니다.} · {detail=11~19|{text=주는 피해가 25% 늘고} {text=치명타 확률이 10%} 높아집니다.} · {detail=20|{text=1.5초간 무적}이 되고 다음 주사위까지 {text=확정 치명타}로 {text=1.75배 피해}를 줍니다.}'},
  {id:'highRoller',tree:'skill',name:'하이 롤러',tier:'prismatic',vals:{winChance:.5,winXp:1.5,winSpin:.15,winMove:.15,winMs:4000,loseChance:.4,loseXp:.7,jackpotXp:3,jackpotPower:.9,jackpotRadius:200,jackpotIcdMs:1000},description:'{text=경험치를 얻을 때} 획득량이 바뀝니다.\n50% — {text=경험치 1.5배}를 얻고, 4초간 검 회전과 이동 속도가 각각 15% 빨라집니다.\n40% — {text=경험치 0.7배}를 얻습니다.\n10% — {text=경험치 3배}를 얻습니다.'},
  {id:'wildCardSpell',tree:'skill',name:'조커 주문',tier:'prismatic',vals:{freeChance:.4,freeScale:.5,refundChance:.35,refundCut:.3,blastPower:1.2,blastRadius:210,blastPush:800,intervalMs:1000},description:'{text=주문을 쓰면} {text=1초에 한 번} 무작위 효과가 발동합니다.\n{detail=추가 주문 40%|{text=장착하지 않은 무작위 주문}의 효과를 얻습니다. {text=\'돌진 베기\'는 제외}됩니다.} · {detail=대기시간 감소 35%|사용한 주문의 대기시간의 30%만큼 {text=모든 스킬의 남은 대기시간}이 줄어듭니다.} · {detail=폭발 25%|주변 적에게 {text=공격력의 120% 피해}를 주고 밀쳐냅니다.}'},
  {id:'casinoRoyale',tree:'storm',name:'카지노 로얄',tier:'transcendent',vals:{intervalMs:7000,durationMs:7000,jackpotChance:.07,goldCrystalXp:6,goldEnemyIcdMs:500,allInBlades:2,allInPower:.45,allInSpin:1.35,allInTaken:1.2,execHpBelow:.3,bossCardIntervalMs:1000,bossCardPower:1.7,bossCardRange:950,bossCardSpeed:820,bustSpeed:.25,bustSurvivePower:5.5,bustSurviveRadius:340,bustSurviveHeal:.2},description:'{text=7초마다} 슬롯이 돌아가 무작위 효과 하나가 {text=7초간} 발동합니다.\n{detail=황금 타임|{text=모든 공격이 치명타}로 적중하고 경험치 결정을 떨어뜨립니다. 같은 적에게선 0.5초마다 결정이 떨어집니다.} · {detail=올인 광풍|{text=검 2자루}를 더 얻고 검이 1.35배 빨리 돕니다. {text=받는 피해는 1.2배}로 늘어납니다.} · {detail=블랙잭 처형|체력이 30%를 넘지 않는 일반·정예 적은 맞히면 {text=처형합니다}. 보스가 있으면 {text=1초마다 블랙잭 카드}를 날려 공격력의 170% 피해를 줍니다.} · {detail=파산 위기|{text=모든 검이 사라지고} {text=이동 속도가 25%} 빨라집니다. 끝나면 주변에 {text=공격력의 550% 피해}를 주고 {text=최대 체력의 20%}를 회복합니다.} · {detail=럭키 777 (7%)|황금 타임과 올인 광풍을 {text=받는 피해 증가 없이 동시에} 얻습니다.}'},
  {id:'jackpotOverdrive',tree:'lance',name:'잭팟 폭주',tier:'transcendent',vals:{baseChance:.07,critChance:.14,damage:3.5,blastPower:1.2,blastRadius:180,icdMs:1000,feverIcdMs:600,feverMs:3000,feverCooldownMs:8000,feverMult:2,feverRefundMs:400},description:'공격이 맞으면 {text=7% 확률(치명타는 14%)}로 {damage=3.5배} 피해와 주변 {atk=120%} 폭발을 일으킵니다(1초마다).\n잭팟이 터지면 3초간 피버가 발동합니다(8초마다). {text=피버 중 확률은 2배}, 잭팟 간격은 0.6초이며 잭팟마다 모든 스킬의 남은 대기시간이 0.4초 줄어듭니다.'},
  {id:'mysteryTicket',tree:'skill',name:'미지의 복권',tier:'silver',vals:{silverChance:.45,goldChance:.45,prismaticChance:.1},description:'이 증강을 고르면 {text=즉시 무작위 증강 1개를 얻습니다}(실버 45%, 골드 45%, 자수정 10%).'},
  {id:'luckyReroll',tree:'skill',name:'행운의 리롤',tier:'silver',vals:{upgradeChance:.1},description:'선택지의 일반 증강을 다시 뽑을 때 {text=10% 확률로 등급이 한 단계 올라갑니다}.'},
  {id:'augmentReforge',tree:'skill',name:'증강 재련',tier:'gold',vals:{count:2},description:'보유한 증강 중 무작위 2개(스킬 획득·초월 제외)를 {text=각각 한 단계 높은 등급의 무작위 증강으로 변환합니다}.'},
  {id:'blackMarketBundle',tree:'skill',name:'암시장 꾸러미',tier:'gold',vals:{count:2,goldChance:.2},description:'이 증강을 고르면 즉시 무작위 실버 증강 2개를 얻습니다. 얻는 증강은 {text=각각 20% 확률로 무작위 골드 증강으로 변환됩니다}.'},
  {id:'prismaticPouch',tree:'skill',name:'보랏빛 주머니',tier:'gold',vals:{count:1},description:'이 증강을 고르면 {text=즉시 무작위 자수정 증강 1개를 얻습니다}.'},
  {id:'silverAlchemy',tree:'skill',name:'은빛 연금술',tier:'prismatic',vals:{fallbackCount:1},description:'{text=보유한 실버 증강}을 각각 {text=무작위 골드}로 바꿉니다(스킬 획득 제외). 바꿀 증강이 없으면 무작위 자수정 증강 1개를 얻습니다.'},
  {id:'gamblerChoice',tree:'skill',name:'도박사의 선택지',tier:'prismatic',vals:{hiddenSlots:1,upChance:{silver:.5,gold:.3,prismatic:.2},transcendentBonusChance:.5},description:'일반 증강 선택에 \'미지의 카드\' 1장이 추가됩니다. 고르면 {text=제안 등급의 무작위 증강}을 얻습니다.\n{text=한 등급 오를 확률}은 실버 50%, 골드 30%, 자수정 20%입니다. 초월은 50% 확률로 골드 증강도 얻습니다.'},
  {id:'goldenSack',tree:'skill',name:'황금 보따리',tier:'prismatic',vals:{count:3},description:'이 증강을 고르면 {text=즉시 무작위 골드 증강 3개}를 얻습니다.'},
  {id:'forbiddenBox',tree:'skill',name:'금지된 상자',tier:'prismatic',vals:{count:1},description:'이 증강을 고르면 {text=즉시 무작위 초월 증강 1개}를 얻습니다.'},
  {id:'tableFlip',tree:'skill',name:'판 뒤집기',tier:'transcendent',vals:{minOwned:10,ratio:.5},description:'무작위로 고른 {text=보유 증강의 절반}을 {text=한 등급 높은} 무작위 증강으로 바꿉니다(스킬 획득 제외, 반올림). 초월은 다른 초월로 바뀝니다.'},
  {id:'persistentAim',tree:'storm',name:'끈질긴 노림수',tier:'silver',vals:{chanceStep:.03,maxChance:.3,keepChance:.1},description:'{text=검 공격이 치명타가 아니면} 다음 검 치명타 확률이 {swordCrit=3%} 높아집니다(최대 30%). {text=치명타가 나면 초기화되지만} 10% 확률로 유지됩니다.'},
  {id:'risingFervor',tree:'titan',name:'기세 축적',tier:'gold',vals:{damagePerStack:.01,maxStacks:25,gainIcdMs:300,blastPower:1.5,blastRadius:220,crystals:3,crystalXp:10,hitLossRatio:.5},description:'공격이 맞을 때마다 주는 피해가 {damage=1%} 늘어납니다(0.3초마다). {text=25번 쌓이면} 기세를 모두 써서 주변에 {atk=150%} 피해를 주고 경험치 결정 3개를 얻습니다. {text=피해를 받으면 기세의 절반을 잃습니다}.'},
  {id:'guardianSpirit',tree:'resolve',name:'수호령',tier:'prismatic',vals:{intervalMs:60000,invulnMs:1000},description:'죽을 피해를 받으면 수호령이 {text=그 피해를 대신 막아 주고} {text=1초 동안 무적이 됩니다}(60초마다).'},
  {id:'skillChainBurst',tree:'skill',name:'스킬 연쇄 폭발',tier:'prismatic',vals:{skills:4,damage:1.75},description:'{text=서로 다른 스킬을 4개 쓸 때마다} 네 번째 스킬이 {damage=1.75배} 피해를 줍니다.'},
  {id:'reverseChainReset',tree:'skill',name:'역순 연쇄 초기화',tier:'prismatic',vals:{skills:4},description:'{text=서로 다른 스킬 4개}를 쓰면 네 번째 스킬의 재사용 대기시간이 초기화됩니다.'},
  {id:'eraOfTurret',tree:'titan',name:'포탑의 시대',tier:'prismatic',vals:{intervalMs:15000,durationMs:7000,everyMs:600,power:.43,radius:135},description:'15초마다 내 자리에 {text=미니 검 포탑이 7초 동안 세워져} {text=0.6초마다 주변 적에게} {atk=43%} 피해를 줍니다.'},
  {id:'eraOfBoomerang',tree:'storm',name:'부메랑의 시대',tier:'silver',vals:{intervalMs:5000,power:.4,range:340,speed:760,radius:44,tickMs:80},description:'5초마다 {text=이동 방향으로 미니 부메랑}이 날아가 경로의 적에게 {atk=40%} 피해를 줍니다.'},
  {id:'eraOfSmite',tree:'storm',name:'벼락의 시대',tier:'prismatic',vals:{charges:5,windowMs:4000,power:1.5,forks:2,forkPower:.5,forkRadius:220},description:'4초 안에 {text=서로 다른 적 5명을 검으로 맞히면} 마지막 적에게 벼락이 떨어져 {atk=150%} 피해를 주고, 주변 적 2명에게 번져 {atk=50%} 피해를 줍니다.'},
  {id:'eraOfWall',tree:'resolve',name:'검벽의 시대',tier:'gold',vals:{intervalMs:10000,durationMs:2000,power:.23,len:160,off:70,push:480,range:300,awayCos:.5,minSpeed:60},description:'{text=적에게서 멀어지면} {text=등 뒤에 2초 동안 작은 검벽이 세워져} 닿은 적에게 {atk=23%} 피해를 주고 밀쳐냅니다(10초마다).'},
  {id:'eraOfIaido',tree:'lance',name:'발도의 시대',tier:'silver',vals:{intervalMs:5000,power:1.25,len:320,width:95},description:'5초마다 {text=다음 검 적중 시} 맞힌 방향의 {text=직선 범위를 즉시 베어} {atk=125%} 피해를 줍니다.'},
  {id:'eraOfSaw',tree:'storm',name:'톱날의 시대',tier:'prismatic',vals:{intervalMs:10000,durationMs:6000,everyMs:300,power:.25,radius:60,orbit:165,count:2,turnMs:2400},description:'10초마다 {text=내 주위를 크게 도는 톱날 2개}가 6초 동안 생겨 닿은 적에게 0.3초마다 {atk=25%} 피해를 줍니다.'},
  {id:'eraOfCross',tree:'lance',name:'교차점',tier:'gold',vals:{allChance:.15,power:1,len:190,width:44,intervalMs:3000},description:'치명타 확률이 {crit=15%} 높아집니다. {crit} {text=발동 시} {text=그 적 자리에 작은 X자 검흔이 그어져} 각 줄이 {atk=100%} 피해를 줍니다(3초마다).'},
  {id:'perfectFinale',tree:'lance',name:'완벽한 피날레',tier:'gold',vals:{hpBelow:.2,hpDamage:.2},description:'{hp} {text=20% 이하인 보스를 검으로 맞히면} 그 보스 최대 {hp=20%} 일섬 피해를 줍니다({text=보스마다 1회}).'},
  {id:'magicBullet',tree:'lance',name:'마법의 탄환',tier:'prismatic',vals:{damage:.1,homing:5,range:520},description:'내 투사체가 가장 가까운 적을 향해 휘어 날아가며 투사체 피해가 {damage=+10%} 늘어납니다.'},
  {id:'eyeOfTyphoon',tree:'storm',name:'태풍의 중심',tier:'prismatic',vals:{windowMs:2000,durationMs:2000,everyMs:300,power:.25,radius:220,pull:110,intervalMs:5000},description:'2초 안에 원을 한 바퀴 그리면 2초 동안 주변에 토네이도가 생겨 적을 끌어당기고 0.3초마다 {atk=25%} 피해를 줍니다(5초마다).'},
  {id:'unlimitedBladeWorks',tree:'lance',name:'무한의 검제',tier:'transcendent',vals:{intervalMs:15000,durationMs:4000,everyMs:120,power:.3,range:680,speed:900,radius:14,spread:180},description:'15초마다 4초 동안 검이 쏟아져} 0.12초마다 {text=가까운 적에게 날아가} {atk=30%} 피해를 줍니다.'},
  {id:'oneStrikeKill',tree:'lance',name:'일격 필살',tier:'prismatic',vals:{intervalMs:10000,bossPower:2.5},description:'10초마다 다음 검 적중 1회가 {text=일반 적은 즉시 처치하고} {text=보스와 정예에게는} {atk=250%} 추가 피해를 줍니다.'},
  {id:'billiardKnockback',tree:'titan',name:'부딪히는 몸',tier:'gold',needsAugment:'knockback',vals:{power:0.5,stunMs:500,minSpeed:60,windowMs:1500},description:'\'중량\'으로 밀쳐낸 적이 {text=벽이나 다른 적과 처음 부딪히면} {atk=50%} 피해를 주고 0.5초 동안 기절시킵니다(다른 적과 부딪히면 {text=둘 다 적용}).'},
  {id:'bladeSlide',tree:'titan',name:'칼날 미끄럼',tier:'prismatic',vals:{damage:0.1,cooldownMs:1200,push:260},description:'검의 {text=안쪽 절반}으로 적을 맞히면 즉시 기본 검 피해의 {sword=1.1배}로 다시 베고 칼끝 방향으로 밀쳐냅니다(적마다 1.2초).'},
  {id:'uncooledBlood',tree:'storm',name:'식지 않는 피',tier:'silver',needsAugment:'bloodlust',vals:{decayMs:1000,damage:0.1},description:'\'피의 갈증\'이 끝날 때 {text=중첩이 한꺼번에 사라지지 않고} {text=1초마다 1중첩씩 줄어듭니다}. 5중첩일 때는 검 피해가 {sword=10%} 늘어납니다.'},
  {id:'overflowingCup',tree:'resolve',name:'넘치는 잔',tier:'gold',needsAugment:'vampLord',vals:{intervalMs:1000,share:1.5,cap:3,radius:220},description:'\'흡혈 군주\'의 보호막이 최대일 때 {text=보호막에 담기지 않은 변환량을 1초간 모아}, {text=주변 적에게 모은 양의 150%를 피해로 줍니다}(최대 {atk=300%}).'},
  {id:'electrified',tree:'storm',name:'대전',tier:'gold',needsAugment:'lightning',vals:{durationMs:2000,everyMs:500,power:0.2,range:240,maxPairs:6},description:'번개 피해를 받은 적은 2초간 전기를 띱니다. {text=0.5초마다 가까운 적끼리 최대 6쌍}을 연결해 {text=번개 선에 닿은 적}에게 {atk=20%} 피해를 줍니다.'},
  {id:'gravityTarget',tree:'titan',name:'끌어당길 자리',tier:'silver',needsAugment:'gravityWell',vals:{intervalMs:9000,windowMs:4000},description:'\'중력 우물\'이 9초마다 생깁니다. {text=최근 4초 안에 스킬로 적을 맞혔다면} {text=마지막으로 맞힌 위치에 생깁니다}.'},
  {id:'bannerRun',tree:'titan',name:'깃발 들고 달리기',tier:'silver',needsAugment:'warBanner',vals:{carryMs:1000},description:'\'전투 깃발\' {range}를 {text=벗어나면} 깃발이 {text=나를 1초 동안 따라온 뒤 발밑에 다시 꽂히며} 남은 지속시간을 이어 갑니다(깃발마다 1회).'},
  {id:'sanctuaryFence',tree:'resolve',name:'성역의 울타리',tier:'silver',needsAugment:'sanctuary',vals:{power:0.3,push:720,cooldownMs:1000},description:'적이 \'수호 성역\' {text=경계를 넘어 들어오면} {atk=30%} 피해를 주고 {text=바깥으로 밀쳐냅니다}(적마다 1초에 한 번).'},
  {id:'underUmbrella',tree:'resolve',name:'우산 아래',tier:'silver',needsAugment:'bladeRain',vals:{spin:0.1},description:'{text=검의 비 안에 서 있는 동안} 비에 닿은 {text=적 투사체가 사라지고} 검이 {spin=10%} 빨리 돕니다.'},
  {id:'execPreview',tree:'titan',name:'처형 예고',tier:'silver',needsAugment:'execCircle',vals:{delayMs:1400,bonusPower:0.75},description:'\'집행 원\'이 {text=1.4초 뒤} 터집니다. 터지기 전에 {text=밀거나 끌어 원에 넣은 적}에게 {atk=75%} 추가 피해를 줍니다.'},
  {id:'doomReserve',tree:'titan',name:'파국 예약',tier:'gold',needsAugment:'doom',vals:{intervalMs:8000,delayMs:3000,power:2,radius:240},description:'8초마다 \'지연된 파국\'이 준비됩니다. {text=다음으로 검으로 맞힌 정예나 보스} 위치에 3초 뒤 {atk=200%} 폭발을 일으킵니다.'},
  {id:'titanSteps',tree:'titan',name:'거인의 발걸음',tier:'prismatic',needsAugment:'titanForm',vals:{intervalMs:750,power:0.33,radius:170,push:650},description:'\'거인화\' {text=상태로 움직이는 동안} 0.75초마다 {text=발밑에 충격파가 일어나} 주변 적에게 {atk=33%} 피해를 주고 밀쳐냅니다.'},
  {id:'aimedParry',tree:'resolve',name:'조준 반사',tier:'gold',needsAugment:'parry',vals:{maxHits:3,homing:6,range:750},description:'\'반사\'한 투사체가 {text=체력이 가장 많은 적을 쫓습니다}(보스 우선). {text=최대 3명을 관통합니다}.'},
  {id:'tipBindGravity',tree:'lance',name:'검 끝 포박',tier:'prismatic',needsAugment:'gravity',vals:{damage:0.15},description:'\'중력장\' 안의 적을 검으로 때리면 {text=항상 칼끝 적중으로 판정}되며 검 피해가 {sword=15%} 늘어납니다.'},
  {id:'bladeCorridor',tree:'storm',name:'검의 회랑',tier:'transcendent',needsAugment:['extraBlade','bladeStorm','rainbowKing','vitalSplit'],vals:{spinPerBlade:0.04,damagePerBlade:0.04,maxBlades:8,minBlades:4,intervalMs:3000,lengthScale:1.6,burstMs:1000},description:'몸 주위를 도는 검마다 회전 속도와 주는 피해가 4%씩 늘어납니다(최대 +32%). {text=4자루 이상이면} {text=3초마다 1초간 모든 검이} {len=1.6배} 길어집니다.'},
  {id:'frozenGarden',tree:'storm',name:'멈춘 정원',tier:'transcendent',needsAugment:'timeGarden',vals:{intervalMs:14000,slow:0.2,share:0.5,cap:4},description:'\'시간 정원\'이 14초마다 열려 안의 적과 투사체를 {slow=80%} 늦춥니다. {text=정원이 닫힐 때 안에 있는 적에게} {text=정원에서 받은 피해의 50%를 다시 줍니다}(적마다 최대 {atk=400%}).'},
  {id:'criticalMass',tree:'titan',name:'임계 질량',tier:'transcendent',needsAugment:'chainReaction',vals:{need:5,power:3,radiusMult:2.2,push:700,stunMs:1200},description:'\'연쇄 폭발\'이 {text=5번 터질 때마다} 임계에 도달해 넓은 범위에 {atk=300%} 피해를 주는 대폭발을 일으킵니다. 맞은 적은 강하게 밀려나고 {text=1.2초 동안 기절}합니다.'},
  {id:'silentStorm',tree:'storm',name:'고요한 폭풍',tier:'gold',needsAll:['top','runner'],vals:{graceMs:1500,decayMs:3000,damage:0.15},description:'{text=움직여도} \'팽이\'와 \'질주 칼날\'의 효과를 1.5초간 유지합니다. 이후 팽이 충전량과 질주 칼날의 추가 보너스가 {text=최대 3초에 걸쳐 줄어듭니다}. 유지되는 동안 검 피해가 {sword=15%} 늘어납니다.'},
  {id:'tipMastery',tree:'lance',name:'칼끝의 극의',tier:'gold',needsAll:['tip','critTip'],vals:{allChance:.15,tipZone:0.3,power:0.3,len:260,width:44},description:'치명타 확률이 {crit=15%} 높아집니다. {text=칼날 끝 30%}로 맞히면 칼끝 적중으로 셉니다. {text=칼끝 치명타}가 나면 적 뒤를 즉시 베어 그 직선의 첫 적에게 {atk=30%} 피해를 줍니다.'},
  {id:'devourShield',tree:'resolve',name:'포식',tier:'gold',needsAll:['vampire','spoils'],vals:{shieldCapBonus:0.1,damage:0.1},description:'\'전리품\'의 {shield} 상한이 최대 {hp=10%}만큼 늘어나고, {shield}이 있는 동안 검 피해가 {sword=10%} 늘어납니다.'},
  {id:'thermalShock',tree:'storm',name:'온도차',tier:'gold',needsAll:['kindling','frostlet'],vals:{power:0.75,radius:160,cooldownMs:3000},description:'{text=불타는 적이 느려지거나 느려진 적에게 불이 붙으면} {text=열충격이 터져} 주변 적에게 {atk=75%} 피해를 줍니다(적마다 3초에 한 번).'},
  {id:'counterRhythm',tree:'lance',name:'맞받는 박자',tier:'gold',needsAll:['toughen','riposte'],vals:{cooldownMs:4000,spin:1.25},description:'\'반격\'과 \'아픈 만큼 단단하게\'의 {text=대기시간이 4초}로 줄어듭니다. {text=반격이 발동하면} 1초간 검이 {spin=1.25배} 빨리 돕니다.'},
  {id:'harvestFestival',tree:'resolve',name:'수확제',tier:'gold',needsAll:['harvest','scent'],vals:{power:0.2,radius:140,enemyCdMs:300},description:'{text=검에 닿아 경험치 결정을 획득할 때마다 폭발해} 주변 적에게 {atk=20%} 피해를 줍니다(적마다 0.3초에 한 번).'},
  {id:'cannonCorpse',tree:'titan',name:'포탄 시체',tier:'prismatic',needsAll:['knockback','corpseBomb'],vals:{pathPower:0.4,blastPower:1.25,range:340,speed:840,radius:140},description:'검으로 처치한 적의 몸이 날아가 {text=처음 부딪힌 적에게} {atk=40%} 피해를 줍니다. 충돌한 곳에서 \'시체 폭발\'을 일으켜 주변 적에게 {atk=125%} 피해를 줍니다.'},
  {id:'triBladeFormation',tree:'storm',name:'삼각 검진',tier:'prismatic',needsAll:['extraBlade','doubleEdge'],vals:{backPower:0.65,bonusPower:0.75,windowMs:1500,cooldownMs:1500},description:'\'쌍날검\'의 작은 검이 나머지 검과 같은 크기로 커져 {atk=65%} 피해를 줍니다. {text=1.5초 안에 서로 다른 검 3자루로 맞힌 적에게} {atk=75%} {text=추가 피해를 줍니다}(적마다 1.5초).'},
  {id:'sereneYard',tree:'resolve',name:'고요한 뜰',tier:'prismatic',needsAll:['timeGarden','sanctuary'],vals:{intervalMs:10000},description:'\'시간 정원\'과 수호 성역이 {text=10초마다 동시에 발밑에 펼쳐집니다}.'},
  {id:'reflectOrbs',tree:'resolve',name:'반사 구슬',tier:'prismatic',needsAll:['orb','parry'],vals:{bonusPower:0.2},description:'\'수호 구슬\'이 적 투사체를 되받아쳐도 {text=구슬이 사라지지 않고 유지되며}, {text=구슬이 반사한 투사체의 피해가} {damage=20%} 늘어납니다.'},
  {id:'executionerEye',tree:'lance',name:'처형인의 눈',tier:'prismatic',needsAll:['guillotine','critExecute'],vals:{hpBelow:0.25,markHpBelow:0.35,targets:2,durationMs:2000,range:320},description:'\'단두대\'의 처형 기준이 {text=체력 25%}로 높아집니다. 처형 시 남은 체력이 {text=35%를 넘지 않는} 주변 일반·정예 적 최대 2명에게 2초간 표식을 남깁니다. 검으로 맞히면 처형합니다.'},
  {id:'kingOfBrink',tree:'resolve',name:'벼랑의 왕',tier:'transcendent',needsAll:['berserk','brink'],vals:{hpBelow:0.3,damage:1.25,invulnMs:1000,intervalMs:30000},description:'체력 30% 이하일 때 검으로 {sword=1.25배} 피해를 줍니다. 이때 {text=죽을 피해를 받으면 체력 1로 버티고} {text=1초 동안 무적이 됩니다}(30초마다).'},
  {id:'thunderLedger',tree:'storm',name:'뇌전 장부',tier:'transcendent',needsAll:['lightning','stormMath'],vals:{markMs:3000,cooldownMs:600,power:0.3},description:'\'연쇄 번개\'로 맞힌 적도 \'폭풍의 계산\'의 횟수에 셉니다. \'폭풍의 계산\'{text=에 맞은 적을 3초 안에 직접 때리면} {atk=30%} {text=번개가 떨어집니다}'},
  {id:'colossusDescent',tree:'titan',name:'거신 강림',tier:'prismatic',needsAll:['colossus','titanForm'],vals:{power:0.75,push:950,cooldownMs:1000},description:'보스가 아닌 적과 몸이 부딪혀도 밀려나지 않고, {text=그 적을 짓밟아} {atk=75%} 피해를 주고 {text=밀쳐냅니다}(적마다 1초에 한 번).'},
  {id:'hammerThrow',tree:'titan',name:'해머 던지기',tier:'prismatic',vals:{intervalMs:7000,spinMs:2000,turnsPerSec:1.5,radius:155,power:0.7,rehitMs:350,push:550,throwSpeed:900,flyMs:700,throwPower:1.5,stunMs:1500},description:'{text=검에 맞은 일반 적을 2초간 돌려} 다른 적에게 {atk=70%} 피해를 주고 밀쳐냅니다. 끝에 던진 적이 다른 적과 부딪히면 {text=둘 다} {atk=150%} 피해를 받고 1.5초간 기절합니다(7초마다).'},
  {id:'yoyoEnemy',tree:'lance',name:'요요',tier:'prismatic',vals:{intervalMs:7000,durationMs:3600,periodMs:900,reach:280,power:0.8,rehitMs:350,push:450},description:'{text=검에 맞은 일반 적을 3.6초간} 요요처럼 이동 방향으로 왕복시킵니다. 부딪힌 적에게 {atk=80%} 피해를 주고 밀쳐냅니다(7초마다).'},
  {id:'giantSwing',tree:'storm',name:'거인의 휘두름',tier:'silver',requires:'giant',vals:{spin:0.2,speed:0.12,cooldownCut:0.05},description:'\'거대 검\'을 켠 동안 검이 {spin=20%} 빨리 돌고 {speed=12%} 빨라집니다. 거대 검의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'twinSwiftStep',tree:'storm',name:'쌍검 보법',tier:'silver',requires:'twinBlade',vals:{speed:0.18,spin:0.15,cooldownCut:0.05},description:'\'쌍검\'을 켠 동안 {speed=18%} 빨라지고 검이 {spin=15%} 빨리 돕니다. 쌍검의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'igniteQuickSpark',tree:'storm',name:'화염 질주',tier:'silver',requires:'ignite',vals:{speed:0.15,spin:0.15,cooldownCut:0.05},description:'\'점화\'가 켜진 동안 {speed=15%} 빨라지고 검이 {spin=15%} 빨리 돕니다. 점화의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'ghostPhaseSpin',tree:'storm',name:'영체 가속',tier:'silver',requires:'ghost',vals:{spin:0.25,afterSpeed:0.2,afterMs:2000,cooldownCut:0.05},description:'\'유체화\'하는 동안 검이 {spin=25%} 빨리 돌고, 유체화가 끝나도 2초 동안 {speed=20%} 빨라집니다.\n{cd=-5%}'},
  {id:'bloodFuelRush',tree:'storm',name:'혈기 질주',tier:'silver',requires:'bloodFuel',vals:{speed:0.2,spin:0.2,cooldownCut:0.05},description:'\'피의 연료\'가 켜진 동안 {speed=20%} 빨라지고 검이 {spin=20%} 빨리 돕니다. 피의 연료의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'exhaustFragile',tree:'lance',name:'허약한 틈',tier:'silver',requires:'exhaust',vals:{vuln:0.15,cooldownCut:0.05},description:'\'탈진\'에 걸린 적이 받는 모든 피해가 {def=15%} 늘어납니다. 탈진의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'igniteLongFlame',tree:'titan',name:'긴 불꽃',tier:'silver',requires:'ignite',vals:{length:0.2,burnExtendMs:2000,cooldownCut:0.05},description:'\'점화\'가 켜진 동안 검이 {len=20%} 길어지고, 점화로 거는 화상의 지속시간이 2초 늘어납니다. 점화의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'turretWideBlade',tree:'titan',name:'장검 포탑',tier:'silver',requires:'turret',vals:{length:0.25,spin:0.2,cooldownCut:0.05},description:'\'검 포탑\'의 검이 {len=25%} 길어지고 {spin=20%} 빨리 돕니다. 검 포탑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'ghostBreath',tree:'resolve',name:'유령의 숨결',tier:'silver',requires:'ghost',vals:{extraMs:1500,damageCut:0.15,cooldownCut:0.05},description:'\'유체화\'의 {text=지속시간이 1.5초 늘어나고}, 유체화하는 동안 피해를 {guard=15%} 방어합니다. 유체화의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'healInstantBurst',tree:'resolve',name:'긴급 치유',tier:'silver',requires:'heal',vals:{instantHeal:0.06,damageCut:0.1,cooldownCut:0.05},description:'\'회복\'을 쓰면 즉시 {hp=6%}를 추가로 회복하고, 회복이 켜진 동안 피해를 {guard=10%} 방어합니다.\n{cd=-5%}'},
  {id:'healDurationExtend',tree:'storm',name:'이어지는 온기',tier:'silver',requires:'heal',vals:{extraMs:2000,spin:0.15,cooldownCut:0.05},description:'\'회복\'의 {text=지속시간이 2초 늘어나고}, 회복이 켜진 동안 검이 {spin=15%} 빨리 돕니다. 회복의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'healVitalEdge',tree:'titan',name:'활력의 검',tier:'silver',requires:'heal',vals:{length:0.2,swordDamage:0.15,cooldownCut:0.05},description:'\'회복\'이 켜진 동안 검이 {len=20%} 길어지고 검 피해가 {sword=15%} 늘어납니다. 회복의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'twinCrossGuard',tree:'resolve',name:'교차 방어',tier:'silver',requires:'twinBlade',vals:{shield:0.06,shieldMs:3000,damageCut:0.1,cooldownCut:0.05},description:'\'쌍검\'을 쓰면 3초 동안 {shield=6%}를 얻습니다. 쌍검을 켠 동안 피해를 {guard=10%} 방어합니다.\n{cd=-5%}'},
  {id:'ghostWispBarrier',tree:'resolve',name:'유령 장막',tier:'silver',requires:'ghost',vals:{shield:0.08,shieldMs:4000,cooldownCut:0.05},description:'\'유체화\'를 쓰면 4초 동안 {shield=8%}를 얻고, {text=걸려 있던 둔화와 속박이 풀립니다}. 유체화의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'healCrisisBoost',tree:'resolve',name:'위기 처방',tier:'silver',requires:'heal',vals:{hpThreshold:0.5,healMult:1.5,damageCut:0.15,buffMs:5000,cooldownCut:0.05},description:'체력이 {text=50% 이하일 때 \'회복\'을 쓰면} 회복량이 1.5배가 되고, 5초 동안 피해를 {guard=15%} 방어합니다.\n{cd=-5%}'},
  {id:'exhaustSiphonSpeed',tree:'storm',name:'기력 탈취',tier:'silver',requires:'exhaust',vals:{speed:0.2,spin:0.2,durationMs:4000,cooldownCut:0.05},description:'\'탈진\'을 쓰면 4초 동안 {speed=20%} 빨라지고 검이 {spin=20%} 빨리 돕니다. 탈진의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'giantCrushSlow',tree:'titan',name:'짓누르는 검압',tier:'silver',requires:'giant',vals:{slow:0.65,vuln:0.1,durationMs:2500,cooldownCut:0.05},description:'\'거대 검\'을 켠 동안 검에 맞은 적은 2.5초 동안 {slow=35%} 느려지고 받는 피해가 {def=10%} 늘어납니다.\n{cd=-5%}'},
  {id:'slamBastion',tree:'resolve',name:'대지 보호막',tier:'silver',requires:'slam',vals:{shield:0.08,shieldMs:3000,damageMinus:0.2,debuffMs:3000,cooldownCut:0.05},description:'\'내려찍기\'를 쓰면 3초 동안 {shield=8%}를 얻습니다. 내려찍기에 맞은 적은 3초 동안 주는 피해가 {damage_minus=20%} 줄어듭니다.\n{cd=-5%}'},
  {id:'igniteAshGuard',tree:'resolve',name:'잿빛 보호막',tier:'silver',requires:'ignite',vals:{shield:0.08,shieldMs:4000,damageMinus:0.15,cooldownCut:0.05},description:'\'점화\'를 쓰면 4초 동안 {shield=8%}를 얻습니다. {text=불타고 있는 적이 주는 피해가} {damage_minus=15%} 줄어듭니다.\n{cd=-5%}'},
  {id:'turretWard',tree:'resolve',name:'수호 포탑',tier:'silver',requires:'turret',vals:{radius:220,damageCut:0.12,shield:0.04,shieldMs:3000,cooldownCut:0.05},description:'\'검 포탑\' {text=가까이 있으면} 피해를 {guard=12%} 방어합니다. 포탑을 세울 때 3초 동안 {shield=4%}를 얻습니다.\n{cd=-5%}'},
  {id:'healCleansingPulse',tree:'resolve',name:'정화의 파동',tier:'silver',requires:'heal',vals:{power:0.8,radius:220,push:700,slow:0.65,slowMs:2500,cooldownCut:0.05},description:'\'회복\'을 쓰면 주변 적을 밀쳐내고 {atk=80%} 피해를 주며, 맞은 적을 2.5초 동안 {slow=35%} 느리게 합니다.\n{cd=-5%}'},
  {id:'reverseMomentum',tree:'storm',name:'역풍 탄력',tier:'silver',requires:'reverse',vals:{speed:0.2,speedMs:2000,perHitRefund:0.05,maxRefund:0.3,cooldownCut:0.05},description:'\'역회전 베기\'를 쓰면 2초 동안 {speed=20%} 빨라지고, {text=맞힌 적 1명당} 역회전 베기의 남은 재사용 대기시간이 {cd=5%} 감소합니다(최대 30%).\n{cd=-5%}'},
  {id:'twinLongEdge',tree:'storm',name:'긴 쌍날',tier:'silver',requires:'twinBlade',vals:{extraLength:0.3,slow:0.7,slowMs:1500,cooldownCut:0.05},description:'\'쌍검\'의 {text=추가 검이} {len=30%} 길어지고, 추가 검에 맞은 적은 1.5초 동안 {slow=30%} 느려집니다.\n{cd=-5%}'},
  {id:'exhaustWideWave',tree:'resolve',name:'넓어지는 탈진',tier:'silver',requires:'exhaust',vals:{radiusScale:1.35,power:0.8,push:650,cooldownCut:0.05},description:'\'탈진\'의 적용 범위가 35% 넓어지고, 탈진을 쓰면 범위 안의 적을 밀쳐내며 {atk=80%} 피해를 줍니다. 탈진의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'exhaustDullShots',tree:'resolve',name:'무뎌진 탄환',tier:'silver',requires:'exhaust',vals:{shotSlow:0.5,shotSlowMs:3000,radius:340,shield:0.07,shieldMs:3000,cooldownCut:0.05},description:'\'탈진\'을 쓰면 주변 적 투사체가 3초 동안 {slow=50%} 느려지고, 3초 동안 {shield=7%}를 얻습니다.\n{cd=-5%}'},
  {id:'giantProjectileCleave',tree:'resolve',name:'거검 파쇄',tier:'silver',requires:'giant',vals:{length:0.1,damagePerClear:0.05,maxBonus:0.25,cooldownCut:0.05},description:'\'거대 검\'을 켠 동안 검이 {len=10%} 더 길어지고 검에 닿은 {text=적 투사체를 지웁니다}. 투사체를 지울 때마다 거대 검이 끝날 때까지 검 피해가 {sword=5%} 늘어납니다(최대 25%).\n{cd=-5%}'},
  {id:'accelShieldSpin',tree:'resolve',name:'회전 방벽',tier:'silver',requires:'accel',vals:{turnsPerShield:2,shield:0.03,maxShield:0.09,shieldMs:3000,cooldownCut:0.05},description:'\'회전 가속\' 동안 {text=검이 2바퀴 돌 때마다} 3초 동안 {shield=3%}를 얻습니다(최대 9%).\n{cd=-5%}'},
  {id:'accelCritSpin',tree:'storm',name:'고속 급소',tier:'silver',requires:'accel',vals:{critChance:0.1,speed:0.15,speedMs:1500,cooldownCut:0.05},description:'\'회전 가속\' 동안 치명타 확률이 {crit=10%} 높아지고, {text=검 치명타가 적중하면} 1.5초 동안 {speed=15%} 빨라집니다.\n{cd=-5%}'},
  {id:'twinCritSync',tree:'lance',name:'쌍검 급소',tier:'silver',requires:'twinBlade',vals:{critChance:0.1,refundMs:200,maxProcsPerCast:5,cooldownCut:0.05},description:'\'쌍검\'을 켠 동안 치명타 확률이 {crit=10%} 높아집니다. {text=쌍검 중 치명타가 적중하면} 쌍검의 남은 재사용 대기시간이 {cd=0.2초} 줄어듭니다(시전당 최대 5회).\n{cd=-5%}'},
  {id:'igniteCinderRefund',tree:'storm',name:'잔불 회수',tier:'silver',requires:'ignite',vals:{hitRefundMs:250,maxRefundMs:4000,cooldownCut:0.05},description:'\'점화\'가 켜진 동안 검으로 적을 맞힐 때마다 점화의 남은 재사용 대기시간이 {cd=0.25초} 줄어듭니다(시전당 최대 4초). 점화의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'ghostChillPass',tree:'storm',name:'한기 통과',tier:'silver',requires:'ghost',vals:{slow:0.65,vuln:0.12,durationMs:2500,cooldownCut:0.05},description:'\'유체화\'하는 동안 {text=몸을 통과한 적은} 2.5초 동안 {slow=35%} 느려지고 받는 피해가 {def=12%} 늘어납니다.\n{cd=-5%}'},
  {id:'ghostReapCd',tree:'lance',name:'영혼 수확',tier:'silver',requires:'ghost',vals:{refundMs:350,maxRefundMs:4200,cooldownCut:0.05},description:'\'유체화\'하는 동안 {text=적을 처음 통과하거나 처치할 때마다} 유체화의 남은 재사용 대기시간이 {cd=0.35초} 줄어듭니다(시전당 최대 4.2초).\n{cd=-5%}'},
  {id:'healKillRefund',tree:'lance',name:'생기 회수',tier:'silver',requires:'heal',vals:{bossHits:5,refundMs:400,icdMs:1000,cooldownCut:0.05},description:'{text=적을 처치하거나 보스·정예를 5번 맞힐 때마다} \'회복\'의 남은 재사용 대기시간이 {cd=0.4초} 줄어듭니다(1초마다). 회복의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'exhaustShatterCd',tree:'lance',name:'탈진 회수',tier:'silver',requires:'exhaust',vals:{bossHits:4,refundMs:500,maxRefundMs:5000,cooldownCut:0.05},description:'\'탈진\'에 걸린 적을 {text=처치하거나 보스·정예를 4번 맞힐 때마다} 탈진의 남은 재사용 대기시간이 {cd=0.5초} 줄어듭니다(시전당 최대 5초).\n{cd=-5%}'},
  {id:'exhaustDrainTouch',tree:'resolve',name:'기력 흡수',tier:'silver',requires:'exhaust',vals:{healPct:0.01,icdMs:1000,cooldownCut:0.05},description:'\'탈진\'에 걸린 적을 검으로 맞히면 {hp=1%}를 회복합니다(1초마다). 탈진의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'reverseLacerate',tree:'lance',name:'역회전 열상',tier:'gold',requires:'reverse',vals:{bleedPower:0.3,bleedMs:4000,bleedBonusMult:1.35,cooldownCut:0.075},description:'\'역회전 베기\'에 맞은 적은 4초 동안 매초 {atk=30%} 출혈 피해를 받습니다. {text=이미 출혈 중인 적에게는} 역회전 베기가 {sword=1.35배} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'reverseDualEdge',tree:'storm',name:'양날 역회전',tier:'gold',requires:'reverse',vals:{mirrorPower:0.85,cooldownCut:0.075},description:'\'역회전 베기\'를 쓰는 동안 {text=반대편에도 환영 검 1자루가 함께 역회전해} 닿은 적에게 {atk=85%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'giantCritWave',tree:'titan',name:'거검 일도',tier:'gold',requires:'giant',vals:{critChance:0.15,wavePower:0.85,len:340,width:64,icdMs:800,cooldownCut:0.075},description:'\'거대 검\'을 켠 동안 치명타 확률이 {crit=15%} 높아집니다. 거대 검 중 치명타가 터지면 검 방향으로 검기를 날려 {atk=85%} 피해를 줍니다(0.8초마다).\n{cd=-7.5%}'},
  {id:'giantVitality',tree:'titan',name:'거인의 활력',tier:'gold',requires:'giant',vals:{lenPerKill:0.04,maxKills:6,healPerKill:0.01,cooldownCut:0.075},description:'\'거대 검\'을 켠 동안 적을 처치할 때마다 거대 검이 끝날 때까지 검이 {len=4%} 더 길어지고 {hp=1%}를 회복합니다(시전당 최대 6회).\n{cd=-7.5%}'},
  {id:'accelOverheat',tree:'storm',name:'과열 회전',tier:'gold',requires:'accel',vals:{burnPower:0.25,burnMs:3000,turnsPerRing:3,ringPower:0.65,ringRadius:210,cooldownCut:0.075},description:'\'회전 가속\' 동안 검에 맞은 적은 3초 동안 매초 {atk=25%} 화상 피해를 받습니다. {text=검이 3바퀴 돌 때마다} 주변에 화염 고리가 퍼져 {atk=65%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'accelCentrifugalReach',tree:'storm',name:'원심 연장',tier:'gold',requires:'accel',vals:{length:0.2,outerDamage:0.25,cooldownCut:0.075},description:'\'회전 가속\' 동안 검이 {len=20%} 길어지고, {text=검의 바깥쪽 절반으로} 적을 맞히면 검 피해가 {sword=25%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'igniteScorchCrit',tree:'lance',name:'작열 치명',tier:'gold',requires:'ignite',vals:{critChance:0.15,burnCritDamage:0.35,burnExtendMs:1500,icdMs:2000,cooldownCut:0.075},description:'\'점화\'가 켜진 동안 치명타 확률이 {crit=15%} 높아집니다. {text=불타고 있는 적에게 주는} 치명타 피해가 {critDmg=35%} 늘어나고, 치명타 적중 시 화상 지속시간이 1.5초 늘어납니다(적마다 2초).\n{cd=-7.5%}'},
  {id:'igniteFlameWave',tree:'storm',name:'화염 검기',tier:'gold',requires:'ignite',vals:{power:0.75,len:380,width:52,icdMs:700,cooldownCut:0.075},description:'\'점화\'가 켜진 동안 {text=검이 한 바퀴 돌 때마다} 이동 방향으로 불꽃 검기를 날려 닿은 적에게 {atk=75%} 피해를 주고 점화 화상을 겁니다(0.7초마다).\n{cd=-7.5%}'},
  {id:'igniteStackingBurn',tree:'storm',name:'겹치는 불길',tier:'gold',requires:'ignite',vals:{maxStacks:3,slow:0.7,slowMs:2000,cooldownCut:0.075},description:'\'점화\'로 거는 화상이 {text=같은 적에게 최대 3회까지 중첩됩니다}. 3중첩이 된 적은 2초 동안 {slow=30%} 느려집니다.\n{cd=-7.5%}'},
  {id:'igniteCauterize',tree:'resolve',name:'화염 정화',tier:'gold',requires:'ignite',vals:{healPerSec:0.01,cooldownCut:0.075},description:'\'점화\'가 켜진 동안 검에 닿은 {text=적 투사체를 태워 없앱니다}. 점화가 켜진 동안 불타는 적이 있으면 매초 {hp=1%}를 회복합니다.\n{cd=-7.5%}'},
  {id:'ghostCritAmbush',tree:'lance',name:'유령 습격',tier:'gold',requires:'ghost',vals:{critChance:0.15,windowMs:3000,critDamage:0.3,cooldownCut:0.075},description:'\'유체화\'하는 동안 치명타 확률이 {crit=15%} 높아집니다. {text=몸을 통과한 적을 3초 안에 검으로 맞히면} 확정 {crit}로 들어가며 치명타 피해가 {critDmg=30%} 늘어납니다(시전당 적별 1회).\n{cd=-7.5%}'},
  {id:'ghostPhaseDodge',tree:'resolve',name:'반투명 회피',tier:'gold',requires:'ghost',vals:{damagePerPass:0.08,maxBonus:0.4,buffMs:2000,cooldownCut:0.075},description:'\'유체화\'하는 동안 {text=적 투사체에 피해를 받지 않고 통과합니다}. 투사체를 통과할 때마다 2초 동안 검 피해가 {sword=8%} 늘어납니다(최대 40%).\n{cd=-7.5%}'},
  {id:'ghostSoulSiphon',tree:'resolve',name:'영혼 흡수',tier:'gold',requires:'ghost',vals:{healPerEnemy:0.01,maxHeal:0.06,power:0.45,cooldownCut:0.075},description:'\'유체화\'하는 동안 {text=적을 처음 통과할 때마다} 그 적에게 {atk=45%} 피해를 주고 {hp=1%}를 회복합니다(시전당 최대 6%).\n{cd=-7.5%}'},
  {id:'ghostPhantomClone',tree:'storm',name:'잔영 유체',tier:'gold',requires:'ghost',vals:{durationMs:3000,power:0.7,maxClones:2,cooldownCut:0.075},description:'\'유체화\'가 시작된 자리와 끝난 자리에 {text=3초 동안 영혼 분신 1명이 남아} 검을 휘두르며 {atk=70%} 피해를 줍니다(최대 2명).\n{cd=-7.5%}'},
  {id:'ghostSlipstream',tree:'storm',name:'유체화 순풍',tier:'gold',requires:'ghost',vals:{cdRate:1.4,extendMs:600,maxExtendMs:1800,cooldownCut:0.075},description:'\'유체화\'하는 동안 {text=다른 모든 스킬의 재사용 대기시간 회복 속도가 1.4배}가 됩니다. 유체화 중 스킬을 쓰면 유체화 지속시간이 0.6초 늘어납니다(시전당 최대 1.8초).\n{cd=-7.5%}'},
  {id:'healRadiantNova',tree:'storm',name:'치유의 빛줄기',tier:'gold',requires:'heal',vals:{power:0.75,radius:210,damageMinus:0.2,debuffMs:3000,cooldownCut:0.075},description:'\'회복\'이 체력을 회복할 때마다 내 주변에 빛의 파동이 퍼져 {atk=75%} 피해를 주고, 맞은 적이 3초 동안 주는 피해를 {damage_minus=20%} 줄입니다.\n{cd=-7.5%}'},
  {id:'healCritBlessing',tree:'lance',name:'활력의 급소',tier:'gold',requires:'heal',vals:{critChance:0.15,critDamage:0.3,extendMs:300,maxExtendMs:2400,cooldownCut:0.075},description:'\'회복\'이 켜진 동안 치명타 확률이 {crit=15%} 높아지고 치명타 피해가 {critDmg=30%} 늘어납니다. {text=회복 중 치명타가 적중하면} 회복의 지속시간이 0.3초 늘어납니다(시전당 최대 2.4초).\n{cd=-7.5%}'},
  {id:'healOverhealFury',tree:'storm',name:'넘쳐나는 생기',tier:'gold',requires:'heal',vals:{damagePerStack:0.08,spinPerStack:0.08,maxStacks:5,buffMs:4000,cooldownCut:0.075},description:'\'회복\'으로 {text=최대 체력을 넘겨 회복할 때마다} 4초 동안 주는 피해가 {damage=8%} 늘고 검이 {spin=8%} 빨리 돕니다(최대 5회).\n{cd=-7.5%}'},
  {id:'healSanctuaryTrail',tree:'resolve',name:'치유의 화단',tier:'gold',requires:'heal',vals:{durationMs:5000,radius:220,healPerSec:0.02,slow:0.65,vuln:0.15,cooldownCut:0.075},description:'\'회복\'을 쓰면 그 자리에 5초 동안 치유 장판이 펼쳐집니다. 장판 안에서는 매초 {hp=2%}를 추가로 회복하고, 장판 위의 적은 {slow=35%} 느려지며 받는 피해가 {def=15%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'healBulletPurge',tree:'resolve',name:'정화 장막',tier:'gold',requires:'heal',vals:{clearRadius:240,shieldPerClear:0.02,maxShield:0.1,shieldMs:3000,cooldownCut:0.075},description:'\'회복\'이 체력을 회복할 때마다 내 주변의 {text=적 투사체를 모두 지웁니다}. 투사체를 지울 때마다 3초 동안 {shield=2%}를 얻습니다(시전당 최대 10%).\n{cd=-7.5%}'},
  {id:'exhaustCritPunish',tree:'lance',name:'무력화 급소',tier:'gold',requires:'exhaust',vals:{critChance:0.15,critDamage:0.35,extendMs:1000,cooldownCut:0.075},description:'\'탈진\'에 걸린 적에게는 치명타 확률이 {crit=15%} 높아지고 치명타 피해가 {critDmg=35%} 늘어납니다. {text=탈진에 걸린 적에게 치명타가 적중하면} 탈진 지속시간이 1초 늘어납니다(시전당 적별 1회).\n{cd=-7.5%}'},
  {id:'exhaustWitherDot',tree:'storm',name:'쇠약의 독기',tier:'gold',requires:'exhaust',vals:{dotPower:0.45,executeHp:0.15,bossDotBonus:0.5,cooldownCut:0.075},description:'\'탈진\'에 걸린 적은 지속시간 동안 매초 {atk=45%} 피해를 받고, {text=일반·정예 적의 체력이 15% 이하가 되면 즉시 처치}합니다. 보스에게는 지속 피해가 {damage=50%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'exhaustWeightCrush',tree:'titan',name:'짓누르는 피로',tier:'gold',requires:'exhaust',vals:{stunMs:1200,bossStunMs:500,knockbackScale:1.5,cooldownCut:0.075},description:'\'탈진\'을 쓰면 범위 안의 {text=일반·정예 적이 1.2초 동안 기절}합니다(보스는 0.5초). 탈진에 걸린 적을 검으로 맞히면 1.5배 멀리 밀쳐냅니다.\n{cd=-7.5%}'},
  {id:'exhaustShieldSteal',tree:'resolve',name:'기력 방벽',tier:'gold',requires:'exhaust',vals:{shieldPerEnemy:0.02,maxShield:0.16,bossShield:0.08,shieldMs:5000,extraDamageMinus:0.15,cooldownCut:0.075},description:'\'탈진\'에 걸린 적 1명마다 5초 동안 {shield=2%}를 얻습니다(최대 16%). {text=보스나 정예를 탈진시키면} 즉시 {shield=8%}를 추가로 얻고, 탈진에 걸린 적이 주는 피해를 추가로 {damage_minus=15%} 줄입니다.\n{cd=-7.5%}'},
  {id:'exhaustChainCollapse',tree:'storm',name:'탈진 붕괴',tier:'gold',requires:'exhaust',vals:{bossHits:6,power:1.1,radius:170,spreadExhaustMs:2000,icdMs:2000,cooldownCut:0.075},description:'\'탈진\'에 걸린 적이 죽거나, {text=탈진에 걸린 보스·정예를 6번 맞히면} 충격파가 터져 주변 적에게 {atk=110%} 피해를 주고 2초 동안 탈진을 겁니다(적마다 2초, 폭발로는 연쇄되지 않음).\n{cd=-7.5%}'},
  {id:'boomerangTether',tree:'storm',name:'부메랑 검실',tier:'prismatic',requires:'boomerang',vals:{everyMs:250,power:0.75,width:28,slow:0.6,slowMs:1000,maxLinks:1,rangeScale:2,durationScale:1.5,cooldownCut:0.1},description:'\'부메랑\'의 {text=비행 거리가 2배로 늘고} 날아가는 동안 {text=나와 부메랑 사이에 검실이 이어져}, 닿은 적에게 0.25초마다 {atk=75%} 피해를 주고 1초 동안 {slow=40%} 느리게 합니다.\n{cd=-10%}'},
  {id:'thrustRipOut',tree:'lance',name:'회수 파열',tier:'prismatic',requires:'thrust',vals:{vuln:0.2,vulnMs:4000,power:1.1,radius:140,cooldownCut:0.1},description:'\'찌르기\'의 {text=회수 타격이 적중하면} 적이 4초 동안 받는 피해가 {def=20%} 늘어나고, 주변에 파열 충격이 일어나 {atk=110%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'thrustLanceClear',tree:'resolve',name:'파공 찌르기',tier:'prismatic',requires:'thrust',vals:{backPowerScale:1.5,blastPower:1.2,blastRadius:140,cooldownCut:0.1},description:'\'찌르기\'가 {text=앞뒤 양방향으로 나가며}(뒤쪽 {damage=1.5배}) 적을 맞히면 경로 끝에 {atk=120%} 충격파를 일으킵니다.\n{cd=-10%}'},
  {id:'turretOverclock',tree:'storm',name:'과충전 포탑',tier:'prismatic',requires:'turret',vals:{spinPerStack:0.1,damagePerStack:0.08,maxStacks:6,pulseMs:1500,pulsePower:0.55,pulseRadius:180,cooldownCut:0.1},description:'\'검 포탑\'이 적을 맞힐 때마다 그 포탑의 검이 {spin=10%} 빨리 돌고 피해가 {damage=8%} 늘어납니다(최대 6회). {text=최대 중첩 포탑은 1.5초마다} 주변에 {atk=55%} 전기 충격파를 일으킵니다.\n{cd=-10%}'},
  {id:'giantSeismicHits',tree:'titan',name:'거신의 진동',tier:'prismatic',requires:'giant',vals:{hitsPerProc:5,power:1.5,radius:260,stunMs:800,icdMs:1000,cooldownCut:0.1},description:'\'거대 검\'을 켠 동안 {text=검이 5번 적중할 때마다} 내 주변에 지진 파동이 퍼져 {atk=150%} 피해를 주고 0.8초 동안 기절시킵니다(1초마다).\n{cd=-10%}'},
  {id:'accelPhantomOrbit',tree:'storm',name:'잔상 궤도',tier:'prismatic',requires:'accel',vals:{turnsPerZone:2,durationMs:1500,everyMs:300,power:0.35,radius:160,maxZones:3,cooldownCut:0.1},description:'\'회전 가속\' 동안 {text=검이 2바퀴 돌 때마다} 현재 자리에 1.5초 동안 회전 잔상이 남아 0.3초마다 {atk=35%} 피해를 줍니다(최대 3개).\n{cd=-10%}'},
  {id:'twinBladeParry',tree:'resolve',name:'쌍검 탄막 베기',tier:'prismatic',requires:'twinBlade',vals:{reflectPower:0.9,speedScale:1.25,flightMs:1800,extendMs:400,maxExtendMs:2000,cooldownCut:0.1},description:'\'쌍검\'의 추가 검이 닿은 {text=적 투사체를 되돌려 보내} {atk=90%} 피해를 줍니다. 투사체를 반사할 때마다 쌍검 지속시간이 0.4초 늘어납니다(시전당 최대 2초).\n{cd=-10%}'},
  {id:'twinResonanceWave',tree:'storm',name:'쌍검 공명진',tier:'prismatic',requires:'twinBlade',vals:{hitsPerProc:6,power:1.2,len:280,width:54,vuln:0.2,vulnMs:3000,icdMs:800,cooldownCut:0.1},description:'\'쌍검\'을 켠 동안 {text=검이 6번 적중할 때마다} 내 주변에 십자 검기가 퍼져 {atk=120%} 피해를 주고, 맞은 적이 3초 동안 받는 피해가 {def=20%} 늘어납니다(0.8초마다).\n{cd=-10%}'},
  {id:'slamShatterWave',tree:'titan',name:'지진 쇄도',tier:'prismatic',requires:'slam',vals:{markMs:4000,power:0.85,radius:135,refundMs:300,maxRefundMs:3000,icdMs:800,cooldownCut:0.1},description:'\'내려찍기\'에 맞은 적은 4초 동안 지진 표식이 남습니다. {text=표식이 남은 적을 검으로 맞힐 때마다} 적 주변에 충격파가 터져 {atk=85%} 피해를 주고, 내려찍기의 남은 재사용 대기시간이 {cd=0.3초} 줄어듭니다(적마다 0.8초, 시전당 최대 3초).\n{cd=-10%}'},
  {id:'igniteFireTrail',tree:'storm',name:'불길의 궤적',tier:'prismatic',requires:'ignite',vals:{speed:0.2,durationMs:3000,everyMs:500,power:0.4,radius:65,spacing:70,maxSegments:10,cooldownCut:0.1},description:'\'점화\'가 켜진 동안 {speed=20%} 빨라지고, {text=지나간 자리에 3초 동안 불길이 남아} 0.5초마다 {atk=40%} 피해를 주고 점화 화상을 겁니다(최대 10구간).\n{cd=-10%}'},
  {id:'ignitePyreExecute',tree:'lance',name:'화장터',tier:'prismatic',requires:'ignite',vals:{burnBonus:0.5,bossBurnBonus:0.4,executeHp:0.2,blastPower:1.4,blastRadius:170,cooldownCut:0.1},description:'\'점화\'의 화상 피해가 {damage=50%} 늘어납니다. {text=불타고 있는 일반·정예 적의 체력이 20% 이하가 되면 즉시 처치}하고 주변에 화염 폭발을 일으켜 {atk=140%} 피해를 줍니다(폭발로는 연쇄되지 않음). 보스에게는 화상 피해가 추가로 {damage=40%} 늘어납니다.\n{cd=-10%}'},
  {id:'ghostSpectralBlades',tree:'storm',name:'영혼 검진',tier:'prismatic',requires:'ghost',vals:{extraBlades:2,power:0.55,length:0.2,cooldownCut:0.1},description:'\'유체화\'하는 동안 {text=유령 검 2자루가 내 주위를 함께 돌며} 각각 {atk=55%} 피해를 줍니다. 유체화하는 동안 모든 검이 {len=20%} 길어집니다.\n{cd=-10%}'},
  {id:'ghostHauntMark',tree:'lance',name:'빙의 표식',tier:'prismatic',requires:'ghost',vals:{markMs:4000,dotPower:0.45,blastPower:1.2,radius:130,stunMs:800,maxMarks:15,cooldownCut:0.1},description:'\'유체화\'하는 동안 통과한 적에게 4초 동안 빙의 표식을 남깁니다(최대 15명). {text=표식이 남은 적은 매초} {atk=45%} 피해를 받고, {text=유체화가 끝나면 모든 표식이 터져} 주변에 {atk=120%} 피해를 주고 0.8초 동안 기절시킵니다.\n{cd=-10%}'},
  {id:'ghostAfterimageNova',tree:'storm',name:'유체화 잔상 폭발',tier:'prismatic',requires:'ghost',vals:{spacing:240,maxOrbs:6,delayMs:1000,power:1.1,radius:150,slow:0.6,slowMs:1500,cooldownCut:0.1},description:'\'유체화\'하는 동안 {text=일정 거리를 이동할 때마다 그 자리에 영혼 구체가 남습니다}(시전당 최대 6개). 구체는 1초 뒤 터져 주변 적에게 {atk=110%} 피해를 주고 1.5초 동안 {slow=40%} 느리게 합니다.\n{cd=-10%}'},
  {id:'ghostAutoPhase',tree:'resolve',name:'위기 유체화',tier:'prismatic',requires:'ghost',vals:{hpThreshold:0.4,autoDurationMs:3000,autoIcdMs:25000,healPerSec:0.02,damageCut:0.25,cooldownCut:0.1},description:'피해를 받아 체력이 {text=40% 이하로 떨어지면} 재사용 대기시간과 별개로 \'유체화\'가 3초 동안 자동 발동합니다(25초마다). 유체화하는 동안 매초 {hp=2%}를 회복하고 피해를 {guard=25%} 방어합니다.\n{cd=-10%}'},
  {id:'healAutoTrigger',tree:'resolve',name:'자동 구급',tier:'prismatic',requires:'heal',vals:{hpThreshold:0.35,autoDurationMs:4000,invulnMs:1000,autoIcdMs:30000,skillCdRate:1.35,cooldownCut:0.1},description:'피해를 받아 체력이 {text=35% 이하로 떨어지면} 재사용 대기시간과 별개로 \'회복\'이 4초 동안 자동 발동하고, 1초 동안 무적이 됩니다(30초마다). 회복이 켜진 동안 모든 스킬의 재사용 대기시간 회복 속도가 1.35배가 됩니다.\n{cd=-10%}'},
  {id:'healRadiantBlades',tree:'storm',name:'성광 검진',tier:'prismatic',requires:'heal',vals:{extraBlades:2,bladePower:0.65,vuln:0.2,vulnMs:3000,endPower:1.6,endRadius:240,stunMs:1000,cooldownCut:0.1},description:'\'회복\'이 켜진 동안 {text=빛의 검 2자루가 내 주위를 함께 돌며} 각각 {atk=65%} 피해를 주고, 맞은 적이 3초 동안 받는 피해가 {def=20%} 늘어납니다. 회복이 끝날 때 주변 적에게 {atk=160%} 피해를 주고 1초 동안 기절시킵니다.\n{cd=-10%}'},
  {id:'healVitalGrowth',tree:'titan',name:'생명의 뿌리',tier:'prismatic',requires:'heal',vals:{maxHpPerCast:0.025,damagePerStack:0.025,maxCap:0.2,cooldownCut:0.1},description:'\'회복\'을 쓸 때마다 최대 체력과 모든 피해가 {text=영구히} 2.5% 늘어납니다(최대 20%).\n{cd=-10%}'},
  {id:'healBeamSmite',tree:'lance',name:'성광의 창',tier:'prismatic',requires:'heal',vals:{targets:3,power:0.5,range:460,stunMs:700,cooldownCut:0.1},description:'\'회복\'이 체력을 회복할 때마다 {text=가장 가까운 적 최대 3명에게 빛의 창이 떨어져} 각각 {atk=50%} 피해를 주고, 맞은 적을 0.7초 동안 기절시킵니다.\n{cd=-10%}'},
  {id:'exhaustMiasmaAura',tree:'resolve',name:'권태의 안개',tier:'prismatic',requires:'exhaust',vals:{durationMs:6000,radius:240,everyMs:500,power:0.45,shotSlow:0.35,cooldownCut:0.1},description:'\'탈진\'을 쓰면 6초 동안 {text=나를 따라다니는 탈진 안개}가 펼쳐집니다. 안개 안의 적은 계속 탈진에 걸리며 0.5초마다 {atk=45%} 피해를 받고, 안개 안의 적 투사체는 {slow=65%} 느려집니다.\n{cd=-10%}'},
  {id:'exhaustPowerTheft',tree:'titan',name:'힘의 강탈',tier:'prismatic',requires:'exhaust',vals:{bossCount:3,lenPerEnemy:0.04,damagePerEnemy:0.06,maxCount:6,spin:0.25,cooldownCut:0.1},description:'\'탈진\'에 걸린 적 1명마다(보스·정예는 3명으로 계산) 검이 {len=4%} 길어지고 주는 모든 피해가 {damage=6%} 늘어납니다(최대 6명 적용). 탈진에 걸린 적이 있으면 검이 {spin=25%} 빨리 돕니다.\n{cd=-10%}'},
  {id:'exhaustAutoWard',tree:'resolve',name:'반사 탈진',tier:'prismatic',requires:'exhaust',vals:{autoDurationMs:3000,autoIcdMs:15000,hpThreshold:0.4,nearRadius:280,damageCut:0.2,cooldownCut:0.1},description:'피해를 받거나 체력이 {text=40% 이하로 떨어지면} 재사용 대기시간과 별개로 주변 적에게 3초 동안 \'탈진\'이 자동 발동합니다(15초마다). 탈진에 걸린 적이 가까이 있으면 피해를 {guard=20%} 방어합니다.\n{cd=-10%}'},
  {id:'exhaustResonanceBreak',tree:'lance',name:'무력 공명',tier:'prismatic',requires:'exhaust',vals:{hits:3,power:1.4,stunMs:800,enemyIcdMs:1500,skillRefundMs:500,refundIcdMs:1000,cooldownCut:0.1},description:'\'탈진\'에 걸린 적을 {text=검이나 스킬로 3번 맞힐 때마다} 공명 파열이 일어나 {atk=140%} 피해를 주고 0.8초 동안 기절시킵니다(적마다 1.5초). 이때 모든 스킬의 남은 재사용 대기시간이 {cd=0.5초} 줄어듭니다(1초마다).\n{cd=-10%}'},
  {id:'igniteSolarBlade',tree:'storm',name:'태양의 검',tier:'transcendent',requires:'ignite',vals:{lengthScale:1.5,burnMult:2,auraRadius:230,auraEveryMs:500,auraPower:0.45,passiveBurnScale:0.5},description:'\'점화\'가 켜지면 검이 {len=50%} 길어지고 {text=점화 화상 피해가 2배}가 됩니다. 점화가 켜진 동안 내 주위에 태양 고리가 펼쳐져 0.5초마다 주변 적에게 {atk=45%} 피해를 주고 점화 화상을 겁니다. {text=점화가 꺼진 동안에도} 검에 맞은 적에게 절반 위력의 점화 화상을 겁니다.'},
  {id:'igniteSupernova',tree:'storm',name:'초신성 연소',tier:'transcendent',requires:'ignite',vals:{threshold:12,bossHeat:3,castHeat:12,power:2.4,radius:220,stunMs:1000,icdMs:2500},description:'\'점화\'의 화상이 피해를 줄 때마다 열기가 1 쌓입니다(보스·정예는 3). {text=열기가 12 쌓일 때마다} 내 주변과 가장 강한 불타는 적 위치에 초신성이 터져 {atk=240%} 피해를 주고 1초 동안 기절시킵니다(2.5초마다, 적별 1회 적중). 점화를 쓰면 즉시 열기를 12 얻습니다.'},
  {id:'ghostPhantomLord',tree:'storm',name:'망령 군주',tier:'transcendent',requires:'ghost',vals:{speed:0.4,everyMs:500,targets:2,power:0.9,range:460,stunMs:600,passiveIcdMs:8000,passiveMs:1500},description:'\'유체화\'를 시전한 동안 {text=무적이 되고} {speed=40%} 빨라지며, 0.5초마다 가까운 적 최대 2명에게 망령 검을 날려 각각 {atk=90%} 피해를 주고 0.6초 동안 기절시킵니다. {text=유체화가 꺼진 동안에도} 8초마다 1.5초 동안 적과 적 투사체를 통과합니다.'},
  {id:'healImmortalDawn',tree:'resolve',name:'불멸의 여명',tier:'transcendent',requires:'heal',vals:{damageScale:1.5,retaliateShare:1.5,capAtk:6,radius:280},description:'\'회복\'이 켜진 동안 {text=체력이 1 아래로 떨어지지 않고} 주는 모든 피해가 {damage=1.5배}로 늘어납니다. 회복이 끝날 때 그동안 받은 피해의 150%를 주변 적에게 폭발 피해로 돌려줍니다(최대 {atk=600%}).'},
  {id:'healEternalSpring',tree:'resolve',name:'영원한 생명의 샘',tier:'transcendent',requires:'heal',vals:{tickMs:500,auraRadius:260,auraPower:0.75,vuln:0.25,passiveHealPerSec:0.015},description:'\'회복\'의 회복 주기가 0.5초로 줄어 {text=회복 횟수가 2배}가 됩니다. 회복이 켜진 동안 내 주위에 성광 결계가 따라다니며 0.5초마다 적 투사체를 지우고 범위 안의 적에게 {atk=75%} 피해를 주며, 그 적이 받는 피해가 {def=25%} 늘어납니다. 회복이 꺼진 동안에도 매초 {hp=1.5%}를 회복합니다.'},
  {id:'exhaustTimeFreeze',tree:'storm',name:'정지된 세계',tier:'transcendent',requires:'exhaust',vals:{range:900,maxTargets:40,freezeMs:2500,bossStunMs:1000,bossSlow:0.2,vuln:0.35},description:'\'탈진\'이 화면 안의 모든 적(최대 40명)에게 적용되고, {text=화면 안의 적 투사체를 모두 지웁니다}. 탈진을 쓰면 일반·정예 적은 2.5초 동안 멈추며, 보스는 1초 기절한 뒤 {slow=80%} 느려집니다. 탈진에 걸린 적이 받는 모든 피해가 {def=35%} 늘어납니다.'},
  {id:'exhaustCurseDomain',tree:'resolve',name:'영원한 탈진의 영역',tier:'transcendent',requires:'exhaust',vals:{durationMs:6000,radius:340,everyMs:1000,power:0.9,lengthScale:1.35,spinScale:1.35,passiveExhaustMs:2500,passiveSlow:0.7,passiveDamageMinus:0.2},description:'\'탈진\'을 쓰면 6초 동안 내 주위에 거대한 탈진의 영역이 펼쳐져, 영역 안의 적은 계속 탈진에 걸리고 매초 {atk=90%} 피해를 받습니다. 영역이 켜진 동안 검이 {len=35%} 길어지고 {spin=35%} 빨리 돌며, {text=탈진이 꺼진 동안에도} 검에 맞은 적은 2.5초 동안 절반 위력의 탈진에 걸립니다.'},
].concat(BOOK.NEW_AUGMENTS);
const SKILLS = [
  {id:'reverse',name:'역회전 베기',cooldown:2000,duration:300,damageScale:1.5,knockback:280,staggerMs:300,description:'검이 반대 방향으로 한 바퀴를 휘두르며 {sword=1.5배} 피해를 가하고, 맞은 적을 밀쳐냅니다.'},
  {id:'giant',name:'거대 검',cooldown:10000,duration:6000,knockback:600,staggerMs:250,damageScale:2.2,lengthScale:1.3,width:58,description:'검이 {len=1.3배} 길어지고 검 피해가 {sword=2.2배}로 늘어나며, 맞은 적을 강하게 밀쳐냅니다.'},
  {id:'accel',name:'회전 가속',cooldown:10000,duration:6000,spinScale:2,damageScale:1.5,description:'검이 {spin=2배} 빨리 돌고 검 피해가 {sword=1.5배}로 늘어납니다.'},
  {id:'thrust',name:'찌르기',cooldown:2000,duration:350,damageScale:1.5,distance:155,stunMs:1000,description:'검을 찌르고 회수하며 각각 {sword=1.5배} 피해를 줍니다.\n맞은 적을 1초 동안 기절시킵니다.'},
  {id:'twinBlade',name:'쌍검',cooldown:10000,duration:6000,damageScale:1,description:'검이 하나 추가됩니다.'},
  {id:'turret',name:'검 포탑',cooldown:6000,duration:6000,damageScale:1,description:'검을 휘두르는 포탑을 세웁니다.'},
  {id:'boomerang',name:'부메랑',cooldown:3000,duration:900,distance:320,damageScale:1.7,description:'검 하나를 이동 방향으로 던져 {sword=1.7배} 피해를 줍니다.'},
  {id:'slam',name:'내려찍기',cooldown:7500,duration:0,radius:192,power:2.5,push:1500,slow:1,slowMs:3000,description:'주변 땅을 내리쳐 {atk=250%} 피해를 주며 크게 밀쳐냅니다.'},
].concat(BOOK.NEW_SKILLS);
// The skills a PvP player starts with when joining straight from the lobby.
const DEFAULT_SKILLS = ['reverse','giant','accel','thrust'];
const SKILL_CAP = 4;
const LEARN_PREFIX = 'learn_';
const GAMBLER_HIDDEN_ID = '__gambler_hidden__';
// Legacy skill cards are kept so existing runs can restore their learned skills.
const LEARN_CARDS = SKILLS.map(s=>({id:LEARN_PREFIX+s.id,learn:s.id,tree:'skill',name:s.name,tier:'silver',description:s.description}));
// Cards that only made sense with QWER keys or skill charges. Kept for old
// runs and the Lab, never offered.
const RETIRED = new Set(['wallImpact','dimShield','xF02','xD05','snowRaid','markChainLeap','combo5','airFlip','xD01','curveDash','dashPathEcho','crescent','mirror','deadlyReflect','bodyBash','meteorBlade','bodyBlade','bladeStorm','turretBlast','turretSwordMerge','sweepAll','wallBang','giantGem','bloodSpellCast','refluxCyclone','centripetal','vacuumSpin','gravityGod','tipFishing','anchorHook','danceTime','auraFishingLine','rootedTop','boomerangPull','parryTaunt','vortexEye','slamPullRim','cycloneTail','eyeOfTyphoon','twin','dashCharge','lastCharge','wallNet','needleReload','xR02','magnetLeap','bloodiedBlade','oathReturn','oathReflect','healSiphon','healerSteal','cloneSight','decoyBackfire','centipedeCut','segmentCut','shieldBreaker','summonerSilence','pullStake','lifeLink','frostShatter','comboRhythm','anchorBlast','chargeBreaker','chargeSnipe','anchorHook','elementReverse','teleportStrike','bloodCraver','mirrorRoom','critInversion','critBlessing','xpBomb','blinkReturn','blinkCharge','decoySwap','perfectTiming','twinBladeMerge','reverseConfuse','slamInterrupt','reverseRewind','turretTeleport','glance','parryPerfectBeat','comboSawWall','wallShotBoost','emergencyBrake','carvedX','igniteFusion','leapSlam','slamPullRim','vortexEye','beatWalk','afterimage','hookStep','houndDash','parryTaunt','shotConductor','magicBullet','mobileZone','zoneDetonate','slowReverse','summonBoost','hazardReversal','smiteStep','decoyMagnet','smallWin','moveShot','windlessZone','centerShift','adaptiveLength','rearGuard','recycleShot','grudge','preemptiveBump','centrifugal','levelReset','focusArc','boomerangSatellite','fanAfterimage','anchorWeight','enemyClash','chargeBait','trapReversal','hpSwap','twinCross','lifeAnchor']);
AUGMENTS.push(
  {id:'skillSlots6',tree:'skill',name:'여섯 갈래 검술',tier:'prismatic',vals:{cap:6},description:'{text=스킬을 최대 6개까지 얻을 수 있습니다}.'},
  {id:'skillSlots8',tree:'skill',name:'여덟 갈래 검술',tier:'transcendent',vals:{cap:8},description:'{text=스킬을 최대 8개까지 얻을 수 있습니다}.'},
  {id:'phaseError',tree:'resolve',name:'위상 오차',tier:'silver',vals:{dodge:0.5,movement:0.25,durationMs:2000,intervalMs:5000},description:'5초마다 다음 받는 피해를 {text=50% 확률로 회피}합니다. 회피에 성공하면 2초 동안 {speed=1.25배} 빨라집니다.'},
  {id:'glitchStep',tree:'storm',name:'글리치 스텝',tier:'silver',vals:{durationMs:1500,movement:0.2,intervalMs:5000},description:'피해를 받으면 1.5초 동안 {speed=1.2배} 빨라지고 {text=적을 통과합니다}(5초마다).'},
  {id:'codeEcho',tree:'storm',name:'잔상 오류',tier:'silver',vals:{intervalMs:5000,delayMs:400,power:0.5,radius:95},description:'5초마다 검에 맞은 적 위치에 {text=0.4초 뒤 잔상 타격이 남아} {atk=50%} 피해를 줍니다.'},
  {id:'glitchClone',tree:'storm',name:'오류 복제',tier:'gold',vals:{intervalMs:7000,durationMs:2500,tickMs:500,range:360,radius:105,power:0.55,slow:0.25,slowMs:1200},description:'7초마다 2.5초 동안 {text=글리치 잔상이 나타나} 0.5초마다 주변 적에게 순간이동하며 {atk=55%} 피해를 주고 1.2초 동안 {slow=25%} 느리게 합니다.'},
  {id:'frameSkip',tree:'resolve',name:'프레임 스킵',tier:'gold',vals:{dodge:1,intervalMs:15000,power:0.9,radius:190,push:650},description:'15초마다 다음 받는 피해를 {text=반드시 회피}하고, 주변 적에게 {atk=90%} 피해를 주며 밀쳐냅니다.'},
);
LEARN_CARDS.forEach(a=>AUGMENTS.push(a));
AUGMENTS.forEach(a=>{a.synergies=synergiesOf(a.id);});
function skillCap(owned,metaArg) {
  const list=owned||[];
  const meta=getMeta(owned,metaArg);
  const base=meta&&meta.enabled&&meta.baseSkillCap?meta.baseSkillCap:SKILL_CAP;
  const cap=['skillSlots6','skillSlots8'].reduce((max,id)=>list.includes(id)?Math.max(max,AUGMENT_VALS[id].cap):max,base);
  return cap+originExtraSlots(owned);
}
function originExtraSlots(owned,kind='slots') {
  return originBlessingsOf(owned).includes('originSlots')?ORIGIN_BLESSINGS.originSlots.vals[kind]:0;
}
// Append the skills learned from 스킬 카드 to the starting list, in pick order.
function learnedSkills(loadout,owned) {
  const list=validSkills(loadout);
  (owned||[]).forEach(id=>{
    const a=typeof id==='string'&&id.startsWith(LEARN_PREFIX)?SKILLS.find(s=>s.id===id.slice(LEARN_PREFIX.length)):null;
    if (a&&!list.includes(a.id)) list.push(a.id);
  });
  return list;
}
// D/F summoner-style spells.
const SPELLS = [
  {id:'blink',name:'돌진 베기',cooldown:8000,duration:260,distance:320,sweepHalfAngle:1.4,lungeReach:30,invulnerable:660,damageScale:2,knockback:1000,staggerMs:450,width:110,push:760,invulnerabilityTailMs:80,description:'이동 방향으로 빠르게 돌진하며 크게 베어 {sword=2배} 피해를 주고 맞은 적을 밀쳐냅니다. 시전 후 {text=0.66초 동안 무적}이 됩니다.'},
  {id:'ghost',name:'유체화',cooldown:20000,duration:6000,movement:1.3,description:'6초 동안 {speed=1.3배} 빨라지고 적을 통과하며 몸 충돌 피해를 받지 않습니다.'},
  {id:'heal',name:'회복',cooldown:25000,duration:5000,amount:0.2,description:'5초 동안 매초 {hp=4%}를 회복합니다.'},
  {id:'ignite',name:'점화',cooldown:20000,duration:7000,burnPower:0.5,burnMs:5000,description:'7초 동안 검에 불이 붙어, 맞은 적을 5초 동안 불태워 매초 {atk=50%} 피해를 줍니다.'},
  {id:'exhaust',name:'탈진',cooldown:20000,duration:6000,radius:420,slow:.4,damageScale:.6,description:'주변 적을 6초 동안 {slow=60%} 느리게 하고 돌진을 막으며, 그 적이 주는 피해를 {damage_minus=40%} 줄입니다.'},
].concat(BOOK.NEW_SPELLS);
const tutorialIgnite = SPELLS.find(s=>s.id==='ignite');
AUGMENTS.push({id:'learn_ignite',learn:'ignite',tree:'skill',name:tutorialIgnite.name,tier:'silver',description:tutorialIgnite.description,tutorialOnly:true});
const DEFAULT_SPELLS = ['blink','heal'];
const SPELL_CAP = 2;
function baseSpellCap(metaArg,owned) {
  const meta=getMeta(owned,metaArg);
  return meta&&meta.enabled&&meta.baseSpellCap?meta.baseSpellCap:SPELL_CAP;
}
function spellCap(metaArg,owned) {
  return baseSpellCap(metaArg,owned)+originExtraSlots(owned,'spellSlots');
}
function validSpells(list,metaArg,owned) {
  const cap=spellCap(metaArg,owned);
  return knownSpells(list).slice(0,cap);
}
const knownSpells=list=>Array.isArray(list)?list.filter((id,i)=>SPELLS.some(s=>s.id===id)&&list.indexOf(id)===i):[];
const validSkills=list=>Array.isArray(list)?list.filter((id,i)=>SKILLS.some(s=>s.id===id)&&list.indexOf(id)===i).slice(0,8+ORIGIN_BLESSINGS.originSlots.vals.slots):[];
// Everything the player has (learned skills and spells), for augment
// requirements. Accepts {skills,spells} or a bare spell list.
function kitOf(loadout) {
  if (Array.isArray(loadout)) return DEFAULT_SKILLS.concat(loadout);
  return validSkills(loadout&&loadout.skills).concat(knownSpells(loadout?.spells));
}
// 단일 스킬 집중: the lost skill follows from the picks made up to that card, so client and server agree without extra state.
function lostSkillOf(owned,loadout) {
  const list=owned||[],at=list.indexOf('singleFocus');
  if (at<0) return null;
  // Only skills held when the card was taken, so later 스킬 카드 do not move the loss.
  const ids=validSkills(loadout).filter(id=>{const k=list.indexOf(LEARN_PREFIX+id);return k<0||k<at;}),seed=list.slice(0,at+1).join('|');
  if (!ids.length) return null;
  let h=at+1;
  for (let i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))%1000003;
  return ids[h%ids.length];
}
function rank(owned,id) {return (owned || []).filter(x=>x===id).length;}
function stackMax(a) {return a.stack ? (a.max || DEFAULT_STACK) : 1;}
// Cumulative XP table for Lv.1..9 (AUGMENT_PLAN.md, 레벨업마다 증강).
// Lv.2-5 keep the old costs; Lv.6-9 cost a bit more because every level now
// brings an augment, so the first boss (2:20) meets Lv.9 with eight picks.
// From Lv.10 each step grows linearly (850 + 83 per level past 9) because PvE XP
// income grows linearly with threat; this lands bosses 2/3/4 at Lv.16/24/33
// (16/25/35 augments, SYNERGY_THRESHOLD_HANDOFF.md).
const LEVEL_XP_TABLE=[0,80,230,470,810,1260,1840,2560,3400];
const LATE_XP_BASE=3400,LATE_XP_STEP=850,LATE_XP_GROWTH=83;
function xpForLevel(level) {
  const lv=Math.max(1,Math.floor(Number(level)||1));
  if (lv<=LEVEL_XP_TABLE.length) return LEVEL_XP_TABLE[lv-1];
  const k=lv-LEVEL_XP_TABLE.length;
  return LATE_XP_BASE+LATE_XP_STEP*k+LATE_XP_GROWTH*k*(k+1)/2;
}
function levelForXp(xp) {
  xp=Number(xp);
  if (!Number.isFinite(xp)||xp<=0) return 1;
  let lv=1;
  while (lv<1000&&xpForLevel(lv+1)<=xp) lv++;
  return lv;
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
// One augment pick on every level-up plus a starting pick at Lv.1 (the first
// skill; Lv.1 = 1, Lv.10 = 10). Boss rewards come on top through `bonus`.
function levelRewards(level) {
  const lv=Math.max(0,Math.floor(Number(level)||0));
  return lv;
}
function offerCount(level,bonus=0) {return levelRewards(level)+Math.max(0,Math.floor(Number(bonus)||0));}
// Combo augments require each skill without adding upgrade levels to either.
const SKILL_UPGRADE_MAX = 5;
function skillUpgradeMax(metaArg,owned) {
  const meta=getMeta(owned,metaArg);
  return meta&&meta.enabled&&meta.skillUpgradeMax?meta.skillUpgradeMax:SKILL_UPGRADE_MAX;
}
function upgradeTargets(a) {
  if (!a||a.learn) return [];
  return a.requiresAll?[]:[].concat(a.requires||[]).filter(id=>SKILLS.some(s=>s.id===id)||SPELLS.some(s=>s.id===id));
}
function skillUpgrades(owned,id) {
  return (owned||[]).filter(aid=>{const a=AUGMENTS.find(x=>x.id===aid);return a&&upgradeTargets(a).includes(id);}).length;
}
function hasOfferConflict(a,ids) {
  return a.offerConflicts?.some(id=>ids.includes(id));
}
function getMeta(owned,explicitMeta) {
  if (explicitMeta) return explicitMeta;
  const ex=Array.isArray(owned)?EXTRAS.get(owned):null;
  return ex&&ex.meta?ex.meta:null;
}
function getBanned(owned,explicitBanned) {
  if (Array.isArray(explicitBanned)) return explicitBanned;
  const ex=Array.isArray(owned)?EXTRAS.get(owned):null;
  return ex&&Array.isArray(ex.banned)?ex.banned:null;
}
function available(a,owned,loadout,metaArg,bannedArg) {
  if (a.learn||RETIRED.has(a.id)) return false;
  const banned=getBanned(owned,bannedArg);
  if (banned&&banned.indexOf(a.id)>=0) return false;
  const meta=getMeta(owned,metaArg);
  if (meta&&meta.enabled) {
    if (meta.lockedSynergies&&meta.lockedSynergies.length) {
      const syns=synergiesOf(a.id);
      for (let i=0;i<syns.length;i++) if (meta.lockedSynergies.indexOf(syns[i])>=0) return false;
    }
    if (meta.lockedAbilities&&meta.lockedAbilities.length) {
      if (a.requires) {
        const req=[].concat(a.requires);
        for (let i=0;i<req.length;i++) if (meta.lockedAbilities.indexOf(req[i])>=0) return false;
      }
      if (a.requiresAll) {
        for (let i=0;i<a.requiresAll.length;i++) if (meta.lockedAbilities.indexOf(a.requiresAll[i])>=0) return false;
      }
    }
  }
  if (upgradeTargets(a).some(id=>skillUpgrades(owned,id)>=skillUpgradeMax(meta))) return false;
  const kit=kitOf(loadout);
  if (a.id==='singleFocus'&&kit.filter(id=>SKILLS.some(s=>s.id===id)).length<2) return false;
  if (a.id==='skillSlots6'&&(owned||[]).includes('skillSlots8')) return false;
  if (a.id==='augmentReforge') {
    const conv=(owned||[]).filter(id=>!String(id).startsWith(LEARN_PREFIX)&&!['augmentReforge','tableFlip'].includes(id)&&(AUGMENTS.find(x=>x.id===id)?.tier||'silver')!=='transcendent');
    if (conv.length<2) return false;
  }
  if (a.id==='tableFlip') {
    const count=(owned||[]).filter(id=>!String(id).startsWith(LEARN_PREFIX)).length;
    if (count<(a.vals?.minOwned||10)) return false;
  }
  if (a.requiresAll && !a.requiresAll.every(id=>kit.includes(id))) return false;
  if (a.conflicts && a.conflicts.some(id=>(owned||[]).includes(id))) return false;
  if (hasOfferConflict(a,owned||[])) return false;
  if (a.needsAugment && ![].concat(a.needsAugment).some(id=>(owned||[]).includes(id))&&!(a.orKit||[]).some(id=>kit.includes(id))) return false;
  if (a.needsAll && !a.needsAll.every(id=>(owned||[]).includes(id))) return false;
  if (a.vals?.minExtra && modifiers(owned).extraBlades<a.vals.minExtra) return false;
  if (a.vals?.minSwordCrit && modifiers(owned).swordCrit + Number.EPSILON < a.vals.minSwordCrit) return false;
  if (a.needsMove && !kit.some(id=>MOVERS.includes(id))) return false;
  if (a.needsStatus && !a.needsStatus.every(k=>STATUS_SOURCES[k].some(id=>kit.includes(id)||(owned||[]).includes(id)))) return false;
  return rank(owned,a.id)<stackMax(a) && (!a.requires || [].concat(a.requires).some(id=>kit.includes(id)));
}
const ORIGIN_ATTACK_SKILLS=['reverse','giant','thrust','twinBlade','turret','boomerang','slam','crossScar','needleRain','iaido','sawThrow','swordWall'];
function isOriginAttackSkill(id,meta) {
  return ORIGIN_ATTACK_SKILLS.includes(id)&&!(meta?.lockedAbilities||[]).includes(id);
}

function rollOriginBlessings(meta,owned,loadout,rng=Math.random) {
  if (!meta?.enabled||!meta.originStar) return {blessings:[],augment:null};
  const eligibleAugments=AUGMENTS.filter(a=>a.tier==='transcendent'&&!a.tutorialOnly&&available(a,owned,loadout,meta));
  const pools=Object.fromEntries(TIERS.map(tier=>[tier.id,Object.keys(ORIGIN_BLESSINGS).filter(id=>ORIGIN_BLESSINGS[id].tier===tier.id)]));
  pools.transcendent=pools.transcendent.filter(id=>{
    if (id==='originFortune') return eligibleAugments.length>0;
    if (id==='originSpecialist') return SKILLS.some(skill=>isOriginAttackSkill(skill.id,meta));
    return true;
  });
  const pick=pool=>pool[Math.floor(rng()*pool.length)];
  let rarityRoll=rng()*Object.values(TIER_ODDS).reduce((sum,weight)=>sum+weight,0);
  const tier=TIERS.find(candidate=>{
    rarityRoll-=TIER_ODDS[candidate.id];
    return rarityRoll<0;
  })||TIERS[TIERS.length-1];
  const blessing=pick(pools[tier.id]);
  const blessings=blessing==='originCluster'?[blessing,pick(pools.silver),pick(pools.gold),pick(pools.prismatic)]:[blessing];
  return {blessings,augment:blessing==='originFortune'?pick(eligibleAugments).id:null};
}

// 길게 숨 참기: the 첫 박자 length multiplier.
function holdBreathLength() {
  return AUGMENT_VALS.holdBreath.length;
}
const MOVERS=['blink'];
// Status reactions only show up once the kit or an owned augment can apply that status.
const STATUS_SOURCES={
  stun:['painEcho','smiteStun','slamLaunch','thrust','crossScar','iaido','slamFreeze','critShock','shardMail','sharpTip','chainCollision','levelShock','rpsSword','godParry','discoBall','dogWalk','bowlingBall','iceSlide','invulnBell','wallRebound','shadowTrap','goblinClub','wallIntercept','xQ07','horizon','reverseKnockStun','iaidoSpiritBomb','slamInterrupt','russianNeedles','wallPinStun','earthPlant','thousandSpears','comboThrustDash','comboIaidoDash','absoluteZero','elementalist','fireworkBlade','hammerThrow','comboThrustWall','comboDecoyBlink','exhaustWeightCrush','veilShatterStun','giantSeismicHits','ghostHauntMark','decoyVortexDoll','bloodFuelBloodBoil','healRadiantBlades','healBeamSmite','exhaustResonanceBreak','veilCounterDischarge','igniteSupernova','ghostPhantomLord','decoyMarchingGolem','exhaustTimeFreeze'],
  slow:['wallChill','endlessScabbard','slam','sawThrow','exhaust','slamFreeze','gravity','relentless','lilliput','sonicBlast','absoluteZero','frozenGarden','xW02','xE02','xD04','xD05','xF03','iaidoTimeSlow','bladeRain','frostMail','escape','corpseFrost','crescent','comboBlinkSlam','timeGarden','frostlet','fireworkBlade','rainbowPrismBlade','chrono','speedSwitch','elementalist','needleFrostTip','crossWideCut','giantCrushSlow','healCleansingPulse','twinLongEdge','ghostChillPass','decoyThorns','decoyWideTaunt','veilChillRim','igniteStackingBurn','healSanctuaryTrail','boomerangTether','ghostAfterimageNova','bloodFuelCrimsonBlades'],
  burn:['ignite','wispEscort','emberBloom','elementalist','rainbowPrismBlade','frictionHeat','accelOverheat','crossSearingX','decoyFireworks','comboSlamIgnite'],
  bleed:['crossScar','bleedingEdge','giantCactus','catSpirit','xQ02','sawBleed','bloodSword','fireworkBlade','rainbowPrismBlade','vitalSplit','bloodFuelBleedEdge','iaidoDeepCut','reverseLacerate','veilRazorAura'],
  lightning:['smite','lightning','stormLord','stormMath','elementalist','staticCharge','slotMachine','blinkLightning','eraOfSmite','rainbowPrismBlade','needleThunderArc'],
};
function canChoose(owned,level,id,offer,bonus=0) {
  owned=owned || [];
  if (owned.length>=offerCount(level,bonus)) return false;
  if (id===GAMBLER_HIDDEN_ID) return !!offer && (offer.options || []).includes(GAMBLER_HIDDEN_ID);
  const a=AUGMENTS.find(a=>a.id===id);
  if (!a || rank(owned,id)>=stackMax(a)) return false;
  return !!offer && (offer.options || []).includes(id);
}
function transcendentLocked(meta,owned,loadout) {
  return !!(owned&&loadout&&!AUGMENTS.some(a=>a.tier==='transcendent'&&available(a,owned,loadout,meta)));
}
// Odds in percent for the matching level or boss offer history.
function tierOdds(pity,boss,goldUp,prismUp,early=false,luck=0,metaArg,owned,loadout) {
  const meta=metaArg||null;
  const lockTrans=transcendentLocked(meta,owned,loadout);
  const base=boss?BOSS_ODDS:TIER_ODDS,target=boss?BOSS_TARGET:TIER_TARGET;
  const silver=goldUp||prismUp?0:base.silver,weights={silver};
  const rareWeight=(early&&!boss&&!goldUp&&!prismUp?EARLY_RARE_WEIGHT:1)*(1+Math.max(0,luck)*0.75);
  let total=silver;
  PITY_TIERS.forEach(id=>{
    const n=Math.max(0,Number(pity&&pity[id])||0),p=target[id];
    weights[id]=(id==='gold'&&prismUp)||(id==='transcendent'&&lockTrans)?0:rareWeight*base[id]*(1+n*(n+1)*p*p/(1+p));
    total+=weights[id];
  });
  const transScale=meta&&meta.enabled?(meta.transcendentOddsScale??1):1;
  const transOdds=total>0?weights.transcendent/total*100:0;
  const scaledTransOdds=transOdds*transScale;
  // Preserve the relative odds of the other grades when redistributing the missing share.
  const otherScale=transOdds<100?(100-scaledTransOdds)/(100-transOdds):1;
  const odds={};
  TIERS.forEach(t=>{
    odds[t.id]=t.id==='transcendent'?scaledTransOdds:total>0?weights[t.id]/total*100*otherScale:0;
  });
  return odds;
}
// The tier that appeared resets its counter; every other counter goes up.
function nextPity(pity,tier) {
  const next={};
  PITY_TIERS.forEach(id=>{
    next[id]=id===tier?0:Math.max(0,Number(pity&&pity[id])||0)+1;
  });
  return next;
}
function rollTier(pity,random,boss,goldUp,prismUp,early,luck=0,metaArg,owned,loadout) {
  const odds=tierOdds(pity,boss,goldUp,prismUp,early,luck,metaArg,owned,loadout);
  let roll=random()*100;
  const hit=TIERS.find(t=>odds[t.id]>0&&(roll-=odds[t.id])<0);
  return (hit||TIERS.slice().reverse().find(t=>odds[t.id]>0)||TIERS[0]).id;
}
const acquisitionTargets=new Map();
const acquisitionAugments=new Map(TIERS.map(({id})=>[id,[]]));
AUGMENTS.forEach(a=>{
  const required=[].concat(a.requires||[]);
  if (a.requiresAll||a.learn||RETIRED.has(a.id)||required.length!==1) return;
  const ability=required[0];
  if (!SKILLS.some(s=>s.id===ability)&&!SPELLS.some(s=>s.id===ability)) return;
  acquisitionTargets.set(a.id,ability);
  acquisitionAugments.get(a.tier).push(a);
});

function acquireAbility(loadout,owned,ability,metaArg) {
  const meta=getMeta(owned,metaArg);
  if (meta&&meta.enabled&&meta.lockedAbilities&&meta.lockedAbilities.indexOf(ability)>=0) return null;
  const skills=validSkills(Array.isArray(loadout)?DEFAULT_SKILLS:loadout?.skills);
  const spells=validSpells(Array.isArray(loadout)?loadout:loadout?.spells,meta,owned);
  const isSpell=SPELLS.some(s=>s.id===ability);
  if (isSpell&&spells.length<spellCap(meta,owned)&&!spells.includes(ability)) {
    return {skills,spells:spells.concat(ability)};
  }
  if (SKILLS.some(s=>s.id===ability)&&skills.length<skillCap(owned,meta)&&!skills.includes(ability)) {
    return {skills:skills.concat(ability),spells};
  }
  return null;
}

function offerOptionAvailable(owned,loadout,id,ability,metaArg) {
  if (id===GAMBLER_HIDDEN_ID) return (owned||[]).includes('gamblerChoice');
  const a=AUGMENTS.find(a=>a.id===id);
  if (!a) return false;
  if (a.learn) {
    return (!ability||ability===a.learn)&&!!acquireAbility(loadout,owned,a.learn,metaArg)&&rank(owned,id)<stackMax(a);
  }
  if (ability) {
    if (acquisitionTargets.get(id)!==ability) return false;
    const kit=acquireAbility(loadout,owned,ability,metaArg);
    return !!kit&&available(a,owned,kit,metaArg);
  }
  return available(a,owned,loadout,metaArg);
}

function drawAcquisition(owned,loadout,tier,random,blockedIds,blockedAbilities,offeredIds=blockedIds,metaArg,synergyFilter) {
  const byAbility=new Map();
  acquisitionAugments.get(tier).forEach(a=>{
    if (synergyFilter&&synergiesOf(a.id).indexOf(synergyFilter)<0) return;
    const ability=acquisitionTargets.get(a.id);
    if (blockedIds.includes(a.id)||blockedAbilities.includes(ability)||hasOfferConflict(a,offeredIds)) return;
    const kit=acquireAbility(loadout,owned,ability,metaArg);
    if (!kit||!available(a,owned,kit,metaArg)) return;
    if (!byAbility.has(ability)) byAbility.set(ability,[]);
    byAbility.get(ability).push(a.id);
  });
  const abilities=Array.from(byAbility.keys());
  if (!abilities.length) return null;
  const ability=abilities[Math.floor(random()*abilities.length)];
  const augments=byAbility.get(ability);
  return {ability,id:augments[Math.floor(random()*augments.length)]};
}

function pickWeightedIndex(pool,owned,counts,random) {
  let total=0;
  const weights=[];
  for (let i=0;i<pool.length;i++) {
    const w=synergyOfferWeight(owned,pool[i].id,counts);
    weights.push(w);
    total+=w;
  }
  if (total<=0) return Math.floor(random()*pool.length);
  let r=random()*total;
  for (let i=0;i<pool.length;i++) {
    r-=weights[i];
    if (r<0) return i;
  }
  return pool.length-1;
}

function drawAugments(owned,loadout,tier,size,random,blockedIds,synergyFilter,metaArg) {
  let remaining=AUGMENTS.filter(a=>a.tier===tier&&!blockedIds.includes(a.id)&&!hasOfferConflict(a,blockedIds)&&available(a,owned,loadout,metaArg));
  if (synergyFilter) remaining=remaining.filter(a=>synergiesOf(a.id).indexOf(synergyFilter)>=0);
  const counts=synergyCounts(owned);
  const picks=[];
  while (picks.length<size&&remaining.length) {
    const idx=pickWeightedIndex(remaining,owned,counts,random);
    const pick=remaining.splice(idx,1)[0];
    picks.push(pick);
    if (pick.offerConflicts) remaining=remaining.filter(a=>!pick.offerConflicts.includes(a.id));
  }
  // Keep one upgrade for the current kit when this tier has one.
  const upgrade=a=>a.requires||a.requiresAll;
  if (tier!=='transcendent'&&picks.length&&!picks.some(upgrade)) {
    const upgradePool=remaining.filter(upgrade);
    if (upgradePool.length) {
      picks[picks.length-1]=upgradePool[pickWeightedIndex(upgradePool,owned,counts,random)];
    }
  }
  return picks.map(a=>a.id);
}

function pickSynergyFocusChoices(owned,loadout,meta,random) {
  const locked=meta&&meta.enabled&&meta.lockedSynergies?meta.lockedSynergies:[];
  const counts=synergyCounts(owned||[]);
  // 우선순위: 발동 중인 시너지 → 보유했지만 미발동 시너지 → 미보유 시너지 (그룹 안에서는 무작위)
  const activeSyns=[];
  const ownedSyns=[];
  const otherSyns=[];
  for (let i=0;i<SYNERGIES.length;i++) {
    const sid=SYNERGIES[i].id;
    if (locked.indexOf(sid)>=0) continue;
    const hasCard=AUGMENTS.some(a=>{
      if (synergiesOf(a.id).indexOf(sid)<0) return false;
      if (available(a,owned,loadout,meta)) return true;
      const ability=acquisitionTargets.get(a.id),kit=ability&&acquireAbility(loadout,owned,ability,meta);
      return !!kit&&available(a,owned,kit,meta);
    });
    if (!hasCard) continue;
    const count=counts[sid]||0;
    if (count<=0) otherSyns.push(sid);
    else if (SYNERGIES[i].tiers.length&&count>=SYNERGIES[i].tiers[0]) activeSyns.push(sid);
    else ownedSyns.push(sid);
  }
  const picks=[];
  const groups=[activeSyns,ownedSyns,otherSyns];
  for (let g=0;g<groups.length;g++) {
    const pool=groups[g];
    while (picks.length<((meta&&meta.synergyChoiceCount)||3)&&pool.length) {
      picks.push(pool.splice(Math.floor(random()*pool.length),1)[0]);
    }
  }
  return picks;
}
function chainUpgradeChance(meta) {
  const r=meta&&meta.enabled?Math.max(0,Math.min(3,Math.floor(meta.chainUpgradeRank||0))):0;
  return r===1?0.20:r===2?0.30:r>=3?0.40:0;
}
function allSilverSweepChance(meta) {
  const r=meta&&meta.enabled?Math.max(0,Math.min(3,Math.floor(meta.allSilverSweepRank||0))):0;
  return r===1?0.25:r===2?0.35:r>=3?0.45:0;
}
function rollOffer(owned,random=Math.random,loadout,pity,level=0,boss=false,goldUp=false,prismUp=false,metaArg,lockedSynergyFilter,goldMinimum=false) {
  owned=owned||[];
  const meta=getMeta(owned,metaArg);
  const kit=kitOf(loadout),abilityCount=kit.length;
  const skills=kit.filter(id=>SKILLS.some(s=>s.id===id)).length;
  const canAcquire=skills<skillCap(owned,meta)||abilityCount-skills<spellCap(meta,owned);
  const early=abilityCount<2;
  const startPick=!boss&&abilityCount===0&&level<=1;
  if (startPick) {
    const pool=LEARN_CARDS.filter(a=>offerOptionAvailable(owned,loadout,a.id));
    if (meta&&meta.enabled&&meta.startSkillChoiceAll&&pool.length) {
      const allIds=pool.map(a=>a.id);
      return {tier:'silver',options:allIds,acquisitions:{},abilityCount,skillOnly:true,startSkillChoiceAll:true,rerolled:allIds.map(()=>false),seen:[],boss:false};
    }
    const remaining=pool.slice(),options=[];
    while (options.length<OFFER_TOTAL&&remaining.length) {
      options.push(remaining.splice(Math.floor(random()*remaining.length),1)[0].id);
    }
    if (!options.length) return null;
    return {tier:'silver',options,acquisitions:{},abilityCount,skillOnly:true,rerolled:options.map(()=>false),seen:[],boss:false};
  }
  if (!boss&&!lockedSynergyFilter&&meta&&meta.enabled&&meta.synergyFocusChance>0&&random()<meta.synergyFocusChance) {
    const synChoices=pickSynergyFocusChoices(owned,loadout,meta,random);
    if (synChoices.length>=2) {
      return {tier:'gold',options:[],acquisitions:{},abilityCount,rerolled:[],seen:[],boss:false,synergyFocusPending:true,synergyFocusChoices:synChoices};
    }
  }
  const gamblerTier=synergyTier(owned,'gambler');
  const luck=(gamblerTier>=9?0.3:gamblerTier>=6?0.2:gamblerTier>=4?0.15:gamblerTier>=2?0.1:0)+(meta&&meta.enabled?meta.luck||0:0);
  const extraSlots=owned.includes('extraOfferSlots')?AUGMENT_VALS.extraOfferSlots.size-OFFER_TOTAL:0;
  const bonusSlot=!!(meta&&meta.enabled&&meta.bonusSlotChance>0&&random()<meta.bonusSlotChance);
  const baseSize=boss?BOSS_OFFER_TOTAL:OFFER_TOTAL;
  const size=baseSize+extraSlots+(gamblerTier>=4?1:0)+(bonusSlot?1:0);
  const acquisitionSize=canAcquire?Math.min(OFFER_MAX_SKILLS,early?4:abilityCount===2?3:abilityCount===3?2:1):0;
  let tier=rollTier(pity,random,boss,goldUp,prismUp,early,luck,meta,owned,loadout);
  let tierSurged=false,chainUpgraded=false;
  if (meta&&meta.enabled&&meta.offerSurgeChance>0&&random()<meta.offerSurgeChance) {
    const tierIds=TIERS.map(t=>t.id);
    // 운명의 가호는 자수정까지만 올린다. 초월은 일반 등급 굴림으로만 나온다.
    const maxIdx=tierIds.indexOf('prismatic');
    const curIdx=tierIds.indexOf(tier);
    if (curIdx>=0&&curIdx<maxIdx) {
      tier=tierIds[curIdx+1];
      tierSurged=true;
      const chainChance=chainUpgradeChance(meta);
      if (chainChance>0) {
        const chainMaxIdx=transcendentLocked(meta,owned,loadout)?tierIds.indexOf('prismatic'):tierIds.length-1;
        for (let step=0;step<3;step++) {
          const idx=tierIds.indexOf(tier);
          if (idx<0||idx>=chainMaxIdx) break;
          if (random()<chainChance) {
            tier=tierIds[idx+1];
            if (tier==='prismatic'||tier==='transcendent') chainUpgraded=true;
          } else {
            break;
          }
        }
      }
    }
  }
  const rest=TIERS.map(t=>t.id).filter(id=>id!==tier);
  const low=prismUp?['silver','gold']:boss||goldUp?['silver']:[];
  const order=[tier].concat(rest.filter(id=>!low.includes(id)),rest.filter(id=>low.includes(id))).filter(id=>!goldMinimum||id!=='silver');
  const acquisitions={},acquiredOptions=[];
  order.forEach(id=>{
    while (acquiredOptions.length<acquisitionSize) {
      const pair=drawAcquisition(owned,loadout,id,random,acquiredOptions,Object.values(acquisitions),acquiredOptions,meta,lockedSynergyFilter);
      if (!pair) break;
      acquiredOptions.push(pair.id);
      acquisitions[pair.id]=pair.ability;
    }
  });
  const regular=[];
  // If a long run exhausts the rolled tier, fill the open slots from the remaining tiers.
  const regularSize=size-acquiredOptions.length;
  order.forEach(id=>{
    if (regular.length>=regularSize) return;
    drawAugments(owned,loadout,id,regularSize-regular.length,random,regular.concat(acquiredOptions),lockedSynergyFilter,meta)
      .forEach(a=>regular.push(a));
  });
  const options=regular.concat(acquiredOptions);
  if (!options.length) return null;
  if (!boss&&!lockedSynergyFilter&&owned.includes('gamblerChoice')) options.push(GAMBLER_HIDDEN_ID);
  const tiers=options.filter(id=>id!==GAMBLER_HIDDEN_ID).map(id=>AUGMENTS.find(a=>a.id===id).tier);
  const doublePick=!boss&&!startPick&&options.length>=2&&!!(meta&&meta.enabled&&meta.doublePickChance>0&&random()<meta.doublePickChance);
  const sweepChance=allSilverSweepChance(meta);
  const allSilver=!boss&&!startPick&&options.length>0&&options.every(id=>{const a=AUGMENTS.find(x=>x.id===id);return a&&a.tier==='silver';});
  const allSilverSweep=allSilver&&sweepChance>0&&random()<sweepChance;
  return {tier:tiers.includes(tier)?tier:tiers[0],options,acquisitions,abilityCount,rerolled:options.map(()=>false),seen:[],boss:!!boss,bonusSlot:bonusSlot||undefined,tierSurged:tierSurged||undefined,chainUpgraded:chainUpgraded||undefined,allSilverSweep:allSilverSweep||undefined,doublePick:doublePick||undefined,picksRemaining:doublePick?2:1,lockedSynergyFilter:lockedSynergyFilter||undefined};
}

const TUTORIAL_ACQUISITIONS={cyclone:'reverse',emberBloom:'ignite',igniteSpread:'ignite'};

function tutorialOffer(owned,loadout,requiredPick,level,_pity,random=Math.random) {
  const card=AUGMENTS.find(a=>a.id===requiredPick);
  if (!card) return null;
  const requiredAbility=TUTORIAL_ACQUISITIONS[requiredPick]||card.learn;
  const options=[];
  const acquisitions={};
  if (requiredAbility) acquisitions[requiredPick]=requiredAbility;
  if (level===1) {
    const pool=LEARN_CARDS.filter(a=>a.tier===card.tier&&a.id!==requiredPick&&offerOptionAvailable(owned,loadout,a.id,undefined,META.NOOP_META));
    while (options.length<OFFER_TOTAL-1&&pool.length) {
      const pick=pool.splice(Math.floor(random()*pool.length),1)[0];
      options.push(pick.id);
    }
  } else {
    while (options.length<OFFER_TOTAL-1) {
      const pair=drawAcquisition(owned,loadout,card.tier,random,[requiredPick].concat(options),Object.values(acquisitions),undefined,META.NOOP_META);
      if (!pair) break;
      options.push(pair.id);
      acquisitions[pair.id]=pair.ability;
    }
    drawAugments(owned,loadout,card.tier,OFFER_TOTAL-1-options.length,random,[requiredPick].concat(options),undefined,META.NOOP_META)
      .forEach(id=>options.push(id));
  }
  options.splice(1,0,requiredPick);
  return {tier:card.tier,options,acquisitions,abilityCount:kitOf(loadout).length,
    rerolled:options.map(()=>false),seen:[],boss:false,tutorial:true,skillOnly:level===1,requiredPick};
}

function rerollOffer(owned,offer,index,random=Math.random,loadout,metaArg) {
  const meta=getMeta(owned,metaArg);
  const options=(offer&&offer.options)||[],rerolled=(offer&&offer.rerolled)||options.map(()=>false);
  const gamblerExtra=synergyTier(owned,'gambler')>=6?1:0;
  const limit=1+((owned||[]).includes('dice')?AUGMENT_VALS.dice.extra:0)+gamblerExtra+(meta&&meta.enabled?meta.extraReroll||0:0),counts=(offer&&offer.rerollCount)||rerolled.map(done=>done?1:0);
  if (offer&&offer.startSkillChoiceAll) return null;
  if (!Number.isInteger(index)||index<0||index>=options.length||(counts[index]||0)>=limit) return null;
  const previous=options[index];
  if (previous===GAMBLER_HIDDEN_ID) return null;
  const seen=(offer.seen||[]).concat(previous);
  const acquisitions=Object.assign({},offer.acquisitions);
  const baseTier=(AUGMENTS.find(a=>a.id===previous)||{}).tier||offer.tier;
  const tierIds=TIERS.map(t=>t.id);
  const lockTrans=transcendentLocked(meta,owned,loadout);
  const maxTierIdx=lockTrans?tierIds.indexOf('prismatic'):tierIds.length-1;
  let cardTier=baseTier,upgraded=false,chainUpgraded=false;
  const hasLucky=(owned||[]).includes('luckyReroll'),metaUp=meta&&meta.enabled?meta.rerollUpgradeChance||0:0;
  if ((hasLucky||metaUp>0)&&!String(previous).startsWith(LEARN_PREFIX)&&!acquisitions[previous]) {
    const idxTier=tierIds.indexOf(baseTier);
    // 증강 운과 성흔(운명의 가호) 운을 함께 반영한다.
    const gamblerTier=synergyTier(owned,'gambler');
    const luck=(gamblerTier>=9?0.3:gamblerTier>=6?0.2:gamblerTier>=4?0.15:gamblerTier>=2?0.1:0)+(meta&&meta.enabled?meta.luck||0:0);
    const baseChance=(hasLucky?AUGMENT_VALS.luckyReroll.upgradeChance:0)+metaUp;
    const chance=Math.min((meta&&meta.enabled&&meta.rerollUpgradeMax)||0.95,baseChance*(1+luck));
    if (idxTier>=0&&idxTier<maxTierIdx&&random()<chance) {
      cardTier=tierIds[idxTier+1];
      upgraded=true;
      const chainChance=chainUpgradeChance(meta);
      if (chainChance>0) {
        for (let step=0;step<3;step++) {
          const curIdx=tierIds.indexOf(cardTier);
          if (curIdx<0||curIdx>=maxTierIdx) break;
          if (random()<chainChance) {
            cardTier=tierIds[curIdx+1];
            chainUpgraded=true;
          } else {
            break;
          }
        }
      }
    }
  }
  const blockedIds=options.concat(seen);
  const otherOptions=options.filter((_,i)=>i!==index);
  let pick;
  const synFilter=offer&&offer.lockedSynergyFilter;
  if (String(previous).startsWith(LEARN_PREFIX)) {
    const pool=LEARN_CARDS.filter(a=>!blockedIds.includes(a.id)&&offerOptionAvailable(owned,loadout,a.id));
    if (!pool.length) return null;
    pick=pool[Math.floor(random()*pool.length)].id;
  } else if (acquisitions[previous]) {
    delete acquisitions[previous];
    const pair=drawAcquisition(owned,loadout,cardTier,random,blockedIds,Object.values(acquisitions),otherOptions,meta,synFilter);
    if (!pair) return null;
    pick=pair.id;
    acquisitions[pick]=pair.ability;
  } else {
    const eligible=a=>a.tier===cardTier&&!blockedIds.includes(a.id)&&!hasOfferConflict(a,otherOptions)&&available(a,owned,loadout,meta)&&(!synFilter||synergiesOf(a.id).indexOf(synFilter)>=0);
    let pool=AUGMENTS.filter(eligible);
    if (!pool.length&&upgraded) {
      upgraded=false;
      chainUpgraded=false;
      cardTier=baseTier;
      pool=AUGMENTS.filter(eligible);
    }
    if (!pool.length) return null;
    pick=pool[pickWeightedIndex(pool,owned,synergyCounts(owned),random)].id;
  }
  let rerollCount=options.map((_,i)=>(counts[i]||0)+(i===index?1:0));
  let chainRerollRecovered=false;
  if (chainUpgraded&&(cardTier==='prismatic'||cardTier==='transcendent')&&!offer.chainRerollRecovered) {
    chainRerollRecovered=true;
    rerollCount=rerollCount.map(c=>Math.max(0,c-1));
  }
  return Object.assign({},offer,{options:options.map((id,i)=>i===index?pick:id),acquisitions,rerolled:rerollCount.map(c=>c>=limit),rerollCount,seen,upgradedIndex:upgraded?index:undefined,allSilverSweep:false,chainUpgraded:(offer.chainUpgraded||chainUpgraded)||undefined,chainRerollRecovered:(offer.chainRerollRecovered||chainRerollRecovered)||undefined,fusionSlotId:offer.fusionSlotId===previous?undefined:offer.fusionSlotId});
}
const SILVER_IDS=new Set(AUGMENTS.filter(a=>a.tier==='silver'&&!a.learn).map(a=>a.id));
const AUGMENT_STACK_MAX=new Map(AUGMENTS.map(a=>[a.id,stackMax(a)]));
const AUGMENT_VALS=Object.fromEntries(AUGMENTS.map(a=>[a.id,a.vals||{}]));
Object.values(ORIGIN_BLESSINGS).forEach(def=>{AUGMENT_VALS[def.id]=def.vals;});
function bowlingBallActive(now){
  const {intervalMs,durationMs}=AUGMENT_VALS.bowlingBall;
  return now%intervalMs<durationMs;
}
const MODIFIERS_CACHE=new Map();
// Per-run facts that are not augment ids: the borrowed 체험 augment and the
// 수집가의 꿈 skip count. Kept beside the owned array so it can be re-read each frame.
const EXTRAS=new WeakMap();
function originBlessingsOf(owned) {
  return EXTRAS.get(owned)?.originBlessings||[];
}
function setExtras(owned,extras) {
  if (!Array.isArray(owned)) return;
  if (extras&&(extras.trial||extras.skipped||extras.goldenKills||(extras.lost&&extras.lost.length)||(extras.devoured&&extras.devoured.length)||(extras.originBlessings&&extras.originBlessings.length)||extras.originSpecialistSkill||extras.meta||(extras.banned&&extras.banned.length))) EXTRAS.set(owned,extras);else EXTRAS.delete(owned);
}
function modifiers(owned) {
  const list=Array.isArray(owned)?owned:null;
  const extras=list?EXTRAS.get(list):null,trial=extras&&extras.trial&&!list.includes(extras.trial)?extras.trial:null,skipped=extras?Math.max(0,Math.floor(extras.skipped)||0):0;
  const lost=extras&&Array.isArray(extras.lost)&&extras.lost.length?extras.lost.slice():null;
  // 변칙 포식 (absorbed variant kinds) and 황금의 시대 (golden kills) are per-run counts the arena keeps on the player.
  const devoured=extras&&Array.isArray(extras.devoured)&&extras.devoured.length?extras.devoured.slice().sort():null,goldenKills=extras?Math.max(0,Math.floor(extras.goldenKills)||0):0;
  const meta=extras&&extras.meta&&extras.meta.enabled?extras.meta:null;
  const originBlessings=originBlessingsOf(list);
  const originSpecialistSkill=originBlessings.includes('originSpecialist')?(extras?.originSpecialistSkill||null):null;
  const originKey=originBlessings.length?'|o:'+originBlessings.join(',')+':'+(originSpecialistSkill||''):'';
  const cacheKey=originKey+(list&&list.length?list.join('|'):'')+(trial||skipped?`|~${trial||''}~${skipped}`:'')+(lost?`|^${lost.join(',')}`:'')+(devoured?`|&${devoured.join(',')}`:'')+(goldenKills?`|*${goldenKills}`:'')+(meta?`|m:${meta.cacheKey}`:'');
  const cached=MODIFIERS_CACHE.get(cacheKey);
  if (cached) return cached;
  const counts=Object.create(null);
  const own={};
  if (list) {
    for (let i=0;i<list.length;i++) {
      const id=list[i];
      if (lost&&lost.includes(id)) {lost.splice(lost.indexOf(id),1);continue;}
      own[id]=true;
      counts[id]=(counts[id]||0)+1;
    }
    if (trial) {own[trial]=true;counts[trial]=1;}
  }
  originBlessings.forEach(id=>{
    if (!ORIGIN_BLESSINGS[id]) return;
    own[id]=true;
    counts[id]=1;
  });
  const n=id=>{
    const c=counts[id];
    if (!c) return 0;
    const cap=ORIGIN_BLESSINGS[id]?1:AUGMENT_STACK_MAX.get(id);
    return cap?Math.min(c,cap):0;
  },has=id=>n(id)>0;
  // v: an augment's own coefficients (its `vals`, editable in the Lab).
  // cut: each stack of a cooldownCut augment multiplies by (1 - cut).
  const v=id=>AUGMENT_VALS[id],cut=id=>(1-v(id).cooldownCut)**n(id),scale=(id,key)=>has(id)?v(id)[key]:1;
  const swordCrit=v('critEdge').chance*n('critEdge')+(has('critTip')?v('critTip').baseChance:0)+(meta?meta.swordCrit:0)+
    ['heavyCrit','critBurst','critLord','critShock','critHeal','weakSpot','bleedingEdge','critHarvest','overCrit','rapierForm','decisiveHit'].reduce((sum,id)=>sum+(has(id)?v(id).chance:0),0);
  const convertedCrit=has('critConversion'),steady=has('steadyDeal');
  const collected=has('collectorDream')?Math.min(v('collectorDream').max,skipped):0;
  const allCritChance=steady?0:v('keenEye').allChance*n('keenEye')+v('originCrit').chance*n('originCrit')+
    ['critChain','criticalOpening','bloodPrice','critStreak','critChainBlast','critJackpot','deadlyReflect','eraOfCross','resonanceSatellite','frostShatter','tipMastery'].reduce((sum,id)=>sum+(has(id)?v(id).allChance:0),0)+(convertedCrit?swordCrit:0);
  const sCounts=synergyCounts(list);
  const synergy={};
  for (let i=0;i<SYNERGIES.length;i++) {
    const syn=SYNERGIES[i];
    const sc=sCounts[syn.id]||0;
    let tier=0;
    for (let j=0;j<syn.tiers.length;j++) {
      if (sc>=syn.tiers[j]) tier=syn.tiers[j];
    }
    synergy[syn.id]=tier;
  }
  const thorns=has('thornBastion')?v('thornBastion'):has('thorns')?v('thorns'):null;
  const movementBase=1+(meta?meta.moveSpeed:0)+v('fleet').movement*n('fleet')+v('originSpeed').movement*n('originSpeed')+v('lightWrist').movement*n('lightWrist')+(has('bodyBlade')?v('bodyBlade').movement:0)+(has('antBody')?v('antBody').movement:0)+(has('speedrunMode')?v('speedrunMode').movement:0)+(synergy.speedDemon>=2?0.15:0)+(synergy.toy>=2?0.1:0);
  const movement=movementBase*scale('titanForm','movement')*(1+collected*(has('collectorDream')?v('collectorDream').movePer:0));
  const silverCount=has('creatorGift')?Math.min(v('creatorGift').maxSilver,list.filter(id=>SILVER_IDS.has(id)).length):0;
  const wristSpin=has('lightWrist')?Math.min(v('lightWrist').maxSpin,Math.max(0,movement-1)*v('lightWrist').conversion):0;
  const swordCount=(has('extraBlade')?v('extraBlade').blades:0)+(has('bladeStorm')?v('bladeStorm').blades:0)+(has('rainbowKing')?v('rainbowKing').blades:0)+(has('vitalSplit')?v('vitalSplit').blades:0);
  const lotto=has('critLotto'),blessed=has('critBlessing')&&!steady&&!lotto,inverted=has('critInversion')&&!steady&&!lotto,rawCrit=(convertedCrit||steady?0:swordCrit)+allCritChance;
  const lengthFlat=(meta?meta.length:0)+v('length').length*n('length')+(has('rapierForm')?v('rapierForm').length:0)+(has('bladeHone')?v('bladeHone').base:0)+(synergy.titan>=2?0.15:0);
  const lengthScale=scale('halfGreatsword','length')*scale('colossus','lengthScale')*scale('invisibleGiantBlade','lengthScale')*scale('titanForm','lengthScale')*scale('disarm','length')*scale('wizard','length')*scale('screenSword','length')*scale('fanBlade','length')*scale('originBigBlade','length');
  const length=(1+lengthFlat)*lengthScale;
  const width=scale('originBigBlade','width')*scale('titanForm','width')*(has('rapierForm')?1-v('rapierForm').widthCut:1)*(synergy.titan>=2?1.15:1)*(synergy.titan>=4?1+Math.max(0,length-1)*0.35:1);
  const demoBonus=synergy.demolitionist>=9?0.6:synergy.demolitionist>=6?0.45:synergy.demolitionist>=4?0.3:synergy.demolitionist>=2?0.15:0;
  const luck=(meta?meta.luck:0)+(synergy.gambler>=9?0.3:synergy.gambler>=6?0.2:synergy.gambler>=4?0.15:synergy.gambler>=2?0.1:0);
  const stackRate=synergy.stacking>=9?1.0:synergy.stacking>=6?0.5:synergy.stacking>=4?0.3:synergy.stacking>=2?0.15:0;
  const stackCapMult=synergy.stacking>=9?2.0:synergy.stacking>=6?1.3:1;
  const stackFullDamage=synergy.stacking>=9?0.05:0;
  const anomalyDodge=synergy.anomaly>=9?0.3:synergy.anomaly>=6?0.2:synergy.anomaly>=2?0.1:0;
  const anomalyDamage=synergy.anomaly>=2?0.1:0;
  const cartoonKnockback=synergy.cartoon>=6?0.5:synergy.cartoon>=2?0.15:0;
  const cartoonSwordDamage=synergy.cartoon>=2?0.1:0;
  const spinBase=1+(meta?meta.spin:0)+v('spin').speed*n('spin')+wristSpin+(has('speedrunMode')?v('speedrunMode').spin:0)+silverCount*(has('creatorGift')?v('creatorGift').spinPerSilver:0)+(synergy.spinManiac>=2?0.15:0)+(synergy.toy>=2?0.1:0);
  const swordDamageBase=1+silverCount*(has('creatorGift')?v('creatorGift').damagePerSilver:0)+anomalyDamage;
  const critChanceScale=blessed||inverted?1:1+luck;
  const critDamageScale=lotto?1:scale('critLord','critDamage')*scale('critConversion','critDamage');
  const result={own, originSpecialistSkill, synergyCounts:sCounts, synergy, luck, stackRate, stackCapMult, stackFullDamage, anomalyDodge, anomalyDamage, cartoonKnockback, cartoonSwordDamage, collected, silverCount,
    spinBase, swordDamageBase, critChanceScale, critDamageScale,
    spin:spinBase*scale('disarm','spin')*scale('screenSword','spin')*scale('fanBlade','spin')*scale('gravityGod','spin')*(1+collected*(has('collectorDream')?v('collectorDream').spinPer:0)),
    hasteCooldown:(meta?1-meta.cooldownCut:1)*cut('originHaste')*cut('haste')*cut('perpetual')*cut('cooldownDecor')*cut('timeSplitter')*cut('singleFocus')*cut('wizard')*cut('invertedControls')*(synergy.chronomancer>=2?0.9:1), spellCooldown:(meta?1-meta.cooldownCut:1)*cut('originHaste')*cut('cooldownDecor')*cut('wizard')*cut('invertedControls'),
    lengthFlat, lengthScale, length, width,
    heartTwin:has('originTwin')?v('originTwin'):null,
    extraBladeDamageScale:1+(synergy.swordResonance>=2?0.15:0),
    summonDamageScale:1+(synergy.summoner>=2?0.15:0),
    summonSizeScale:1+(synergy.summoner>=4?0.25:0),
    summonSpeedScale:1+(synergy.summoner>=6?0.25:0),
    explosionDamageScale:1+demoBonus,
    explosionRadiusScale:1+demoBonus,
    fireDamageScale:1+(synergy.pyromancer>=2?0.15:0),
    controlScale:1+(synergy.dominator>=9?1.0:synergy.dominator>=4?0.4:synergy.dominator>=2?0.2:0),
    controlBonusDamage:synergy.dominator>=9?0.5:synergy.dominator>=4?0.2:0,
    giantDuration:SKILLS.find(s=>s.id==='giant').duration+v('duration').giantMs*n('duration'), giantCooldownCut:0,
    reverseCooldown:cut('xQ01')*cut('cyclone')*cut('reverse')*cut('reverseGale')*cut('reverseKnockStun')*cut('merryGoRound')*cut('reverseConfuse')*cut('passiveReverse')*cut('reverseRewind')*cut('headwindReflect')*cut('vortexEye')*cut('breakFlow')*cut('reverseHarvest')*cut('dizzyVortex')*cut('cycloneTail')*cut('refluxCyclone')*cut('reverseEcho')*cut('reverseCrit')*cut('reverseMomentum')*cut('reverseLacerate')*cut('reverseDualEdge')*cut('reverseRebound')*cut('reverseWindBlade'), cycloneDamage:scale('cyclone','damage'),
    thrustCooldown:cut('reach')*cut('pierce')*cut('xQ02')*cut('pursuit')*cut('critThrust')*cut('twin')*cut('mirror')*cut('thrustPierce')*cut('stakePin')*cut('pierceLance')*cut('piercingExecute')*cut('pullStitches')*cut('returningFlames')*cut('thrustRipOut')*cut('thrustLanceClear')*cut('rethrust'),
    giantCooldown:cut('xW01')*cut('duration')*cut('quake')*cut('giantPulse')*cut('giantShatter')*cut('fixedGiantBlade')*cut('tipWeight')*cut('heavySteps')*cut('earthPlant')*cut('giantSlayerBlade')*cut('quakeGiant')*cut('giantSwing')*cut('giantCrushSlow')*cut('giantProjectileCleave')*cut('giantCritWave')*cut('giantVitality')*cut('giantSeismicHits'),
    accelCooldown:cut('chain')*cut('tempest')*cut('accelBurst')*cut('spinInertia')*cut('windbreakSpin')*cut('sprintSpin')*cut('centrifugalThrow')*cut('emergencyBrake')*cut('gearTeeth')*cut('mainspring')*cut('tempestEye')*cut('accelShieldSpin')*cut('accelCritSpin')*cut('accelOverheat')*cut('accelCentrifugalReach')*cut('accelPhantomOrbit')*cut('accelOverload'),
    twinBladeCooldown:cut('xR01')*cut('frenzy')*cut('twinCross')*cut('twinCrossBlast')*cut('twinBladeMerge')*cut('lingeringTwin')*cut('twinOrbitDetour')*cut('shadowTwinBlade')*cut('growingTwinBlades')*cut('houndTwinBlade')*cut('twinSwiftStep')*cut('twinCrossGuard')*cut('twinLongEdge')*cut('twinCritSync')*cut('twinBladeParry')*cut('twinResonanceWave'),
    turretCooldown:cut('xR02')*cut('turretTwin')*cut('turretBlast')*cut('turretSlam')*cut('turretLink')*cut('turretRebellion')*cut('turretSwordMerge')*cut('turretTeleport')*cut('decoyTurret')*cut('throwTurret')*cut('turretSupportFire')*cut('turretWideBlade')*cut('turretWard')*cut('turretOverclock'),
    slamCooldown:cut('xR03')*cut('aftershock')*cut('slamPullRim')*cut('crackedEarth')*cut('quakeLine')*cut('reboundSlam')*cut('slamInterrupt')*cut('fallingSlamBlades')*cut('chargedSlam')*cut('doubleTremor')*cut('leapSlam')*cut('followingAftershock')*cut('wideSlam')*cut('slamEcho')*cut('slamFreeze')*cut('slamBastion')*cut('slamShatterWave')*cut('slamLaunch'),
    dashInvulnerable:(has('highwayDash')?v('highwayDash').invulnerableMs:SPELLS.find(s=>s.id==='blink').invulnerable)+(has('hookStep')?v('hookStep').invulnerableMs:0)+(has('chainRush')?v('chainRush').invulnerableMs:0), fortressLength:scale('fortress','lengthScale'), reach:(1+v('reach').range*n('reach')+(has('thrustPierce')?v('thrustPierce').range:0))*scale('thousandSpears','rangeScale'), pierce:1+v('pierce').damage*n('pierce'),
    hpScale:scale('originMaxHp','hpScale')*scale('colossus','hpScale')*scale('untouchable','hpScale')*scale('invisibleGiantBlade','hpScale')*scale('allIn','hpScale')*scale('shieldDump','hpScale')*scale('glassCannonApex','hpScale')*scale('oneShotDuel','hpScale')*scale('vitalSplit','hpScale')*(synergy.resolve>=9?1.3:synergy.resolve>=2?1.15:1), hpCapRatio:scale('glassCannon','hpCap'), bodyScale:scale('antBody','bodyScale')*scale('invisibleGiantBlade','bodyScale'),
    movement, movementBase,
    damageTaken:((1-v('originGuard').damageCut)**n('originGuard'))*((1-v('armor').damageCut)**n('armor'))*(synergy.resolve>=9?0.85:synergy.resolve>=2?0.92:1), thornsPower:thorns?.power||0,
    lightningChance:has('lightning')?v('lightning').chance:0, corpseBomb:has('corpseBomb')?v('corpseBomb').power:0, orbs:has('orb')?(has('orbPrism')?v('orbPrism').count:v('orb').count):0, orbRegen:has('orbVolley')?v('orbVolley').regenMs:has('orbPrism')?v('orbPrism').regenMs:v('orb').regenMs,
    swordCrit, critChance:lotto||blessed||inverted?0:convertedCrit||steady?0:swordCrit*(1+luck), allCritChance:lotto?v('critLotto').chance*(1+luck):blessed?v('critBlessing').chance:inverted?1:allCritChance*(1+luck),
    critDamage:lotto?(v('critLotto').critDamage+(synergy.crit>=2?0.15:0)+Math.max(0,rawCrit-v('critLotto').chance)*(.5+(has('overCrit')?v('overCrit').damage:0))):(2+(meta?meta.critDamage:0)+v('heavyCrit').critDamage*n('heavyCrit')+(synergy.crit>=2?0.15:0))*scale('critLord','critDamage')*scale('critConversion','critDamage')+(blessed?rawCrit*v('critBlessing').damage:0)+(inverted?Math.max(v('critInversion').minCritDamage-2,v('critInversion').bonusCritDamage-rawCrit*100*v('critInversion').penaltyPerPct):0),
    blinkCooldown:cut('blinkStrike')*cut('dashReflect')*cut('dashGuard')*cut('dashMark')*cut('dashRefund')*cut('momentum')*cut('xE02')*cut('pursuitDash')*cut('mirrorDash')*cut('dashFlame')*cut('dashCancel')*cut('windPath')*cut('twinEndBlink')*cut('xD01')*cut('blinkCharge')*cut('blinkReturn')*cut('dashCharge')*cut('curveDash')*cut('dashPathEcho'), ghostCooldown:cut('xD02')*cut('ghostPhaseSpin')*cut('ghostBreath')*cut('ghostWispBarrier')*cut('ghostChillPass')*cut('ghostReapCd')*cut('ghostCritAmbush')*cut('ghostPhaseDodge')*cut('ghostSoulSiphon')*cut('ghostPhantomClone')*cut('ghostSlipstream')*cut('ghostSpectralBlades')*cut('ghostHauntMark')*cut('ghostAfterimageNova')*cut('ghostAutoPhase'), igniteCooldown:cut('wildfire')*cut('igniteQuickSpark')*cut('igniteLongFlame')*cut('igniteAshGuard')*cut('igniteCinderRefund')*cut('igniteScorchCrit')*cut('igniteFlameWave')*cut('igniteStackingBurn')*cut('igniteCauterize')*cut('igniteFireTrail')*cut('ignitePyreExecute')*cut('burningWeakness'), exhaustCooldown:cut('exhaustFragile')*cut('exhaustSiphonSpeed')*cut('exhaustWideWave')*cut('exhaustDullShots')*cut('exhaustShatterCd')*cut('exhaustDrainTouch')*cut('exhaustCritPunish')*cut('exhaustWitherDot')*cut('exhaustWeightCrush')*cut('exhaustShieldSteal')*cut('exhaustChainCollapse')*cut('exhaustMiasmaAura')*cut('exhaustPowerTheft')*cut('exhaustAutoWard')*cut('exhaustResonanceBreak'), bloodFuelCooldown:cut('bloodFuelRush'), healCooldown:cut('healInstantBurst')*cut('healDurationExtend')*cut('healVitalEdge')*cut('healCrisisBoost')*cut('healCleansingPulse')*cut('healKillRefund')*cut('healRadiantNova')*cut('healCritBlessing')*cut('healOverhealFury')*cut('healSanctuaryTrail')*cut('healBulletPurge')*cut('healAutoTrigger')*cut('healRadiantBlades')*cut('healVitalGrowth')*cut('healBeamSmite'),
    vampireHeal:v('vampire').heal*n('vampire'), longThrow:1+v('longThrow').distance*n('longThrow')+(has('boomerangOrbit')?v('boomerangOrbit').range:0), throwSize:1+v('longThrow').size*n('longThrow'), boomerangCooldown:cut('longThrow')*cut('boomerangOrbit')*cut('boomerangMagnet')*cut('boomerangSplit')*cut('boomerangSwarm')*cut('boomerangDrag')*cut('boomerangPull')*cut('ricochetBoomerang')*cut('emptyHandWeight')*cut('returnStrike')*cut('homingBoomerang')*cut('boomerangHover')*cut('wildBoomerang')*cut('prismBoomerang')*cut('boomerangTether'),
    momentum:(1+v('momentum').distance*n('momentum'))*scale('flashSlash','distScale'), momentumDamage:1+v('momentum').damage*n('momentum'), dashCooldown:1, xpScale:scale('harvest','xp')*scale('scent','xp')*scale('endlessLevelUp','xp'), pveXpScale:scale('brobdingnag','xp')*scale('speedrunMode','xp')*scale('endlessLevelUp','xp'), statScale:scale('endlessLevelUp','statScale'), contactTaken:thorns?.contactTaken??1, contactGap:has('untouchable')?v('untouchable').gap:0,
    damageScale:scale('originDamage','damage')*swordDamageBase*scale('glassCannon','damage')*scale('invertedControls','damage')*scale('glassCannonApex','damage')*scale('titanForm','damage')*scale('debt','damage')*scale('disarm','damage')*scale('screenSword','damage')*scale('bloodAltar','damage')*(1+collected*(has('collectorDream')?v('collectorDream').damagePer:0)),
    healScale:scale('debt','heal')*(synergy.immortal>=9?1.3:synergy.immortal>=2?1.15:1), magnet:has('scent'),
    twinScale:has('bladeDanceCycle')?v('bladeDanceCycle').damageScale:has('houndTwinBlade')?v('houndTwinBlade').damageScale:0,
    thrustCharges:1, extraBlades:has('giantSatellite')?Math.min(1,swordCount):swordCount,
    reverse:has('reverse'),chain:has('chain'),tempest:has('tempest'),knockback:has('knockback')||has('goblinClub'),
    tip:has('tip'),quake:has('quake'),pursuit:has('pursuit'),pursuitDash:has('pursuitDash'),execute:has('execute'),
    twin:has('twin'),spoils:has('spoils'),immortal:has('immortal'),
    thorns:!!thorns,contactKnockback:thorns?.contactKnockback??1,vampire:has('vampire'),berserk:has('berserk'),
    harvest:has('harvest'),top:has('top'),cyclone:has('cyclone'),runner:has('runner'),
    lightning:has('lightning'),orb:has('orb'),bloodlust:has('bloodlust'),doubleEdge:has('doubleEdge'),
    guillotine:has('guillotine'),riposte:has('riposte'),blinkStrike:has('blinkStrike'),parry:has('parry'),
    turretTwin:has('turretTwin'),aftershock:has('aftershock'),wildfire:has('wildfire'),frenzy:has('frenzy'),
    glassCannon:has('glassCannon'),mirror:has('mirror'),mirrorDash:has('mirrorDash'),chrono:has('chrono'),
    bladeStorm:has('bladeStorm'),stormLord:has('stormLord'),perpetual:has('perpetual'),titanForm:has('titanForm'),
    chainReaction:has('chainReaction'),firstBeat:has('firstBeat'),breather:has('breather'),critEdge:has('critEdge'),stormMath:has('stormMath'),brink:has('brink'),guardians:has('guardians'),vampLord:has('vampLord'),gravity:has('gravity')};
  result.bladeEdgeBonus=0;
  result.bladeEdgeScale=1;
  if (has('bladeEdgeConvert')) {
    const edge=v('bladeEdgeConvert');
    result.bladeEdgeScale=1+Math.max(0,result.length-1)*edge.ratio;
    result.lengthFlat=0;result.lengthScale=1;result.length=1;
  }
  if (has('anomalyDevour')&&devoured) {
    const d=v('anomalyDevour'),ate=kind=>devoured.indexOf(kind)>=0;
    if (ate('swift')) result.movement*=1+d.swift;
    if (ate('frenzy')) {result.hasteCooldown*=1-d.frenzy;result.spellCooldown*=1-d.frenzy;}
    if (ate('split')) result.extraBlades+=1;
    if (ate('shield')) result.damageTaken*=1-d.shield;
    if (ate('giant')) result.hpScale*=1+d.giant;
  }
  if (has('goldenAge')&&goldenKills) result.damageScale*=1+Math.min(Math.max(1,Math.round(v('goldenAge').max*stackCapMult)),goldenKills)*v('goldenAge').damage;
  if (MODIFIERS_CACHE.size>=256) MODIFIERS_CACHE.delete(MODIFIERS_CACHE.keys().next().value);
  MODIFIERS_CACHE.set(cacheKey,result);
  return result;
}
// Base player stats; editable from the Lab's 플레이어 tab.
const PLAYER_BASE={hp:80,hpPerLevel:8,damage:12.5,damagePerLevel:0.8,moveAccel:3.6,swSpeedDeg:180,swLength:110,swWidth:44,bladeGap:15,r:25,knockback:175};
// 유리 대포 leaves part of the health bar permanently empty: hp never refills past this.
function hpCap(hpmax,owned) {return Math.round((hpmax||PLAYER_BASE.hp)*modifiers(owned).hpCapRatio);}
// 일반 is the reference difficulty; harder ones lower player attack back to 1x and raise enemy damage.
const normalPve={playerHp:1.5,enemyHp:1,attack:1.5};
// 일반 is the fixed baseline: PvP, Lab and DPS practice use it whatever difficulty is picked.
const BASE_RULES=normalPve;
const PVE_DIFFICULTIES={
  easy:Object.assign({},normalPve,{playerHp:normalPve.playerHp*1.5,startingAugments:2,variantChance:0}),
  normal:Object.assign({},normalPve,{variantChance:.15}),
  // 하드·슈퍼하드: 내 공격력이 일반의 2/3로 줄고 적 공격력이 오른다.
  hard:Object.assign({},normalPve,{attack:1,enemyAttack:1.6,variantChance:.25}),
  'super-hard':Object.assign({},normalPve,{attack:1,enemyAttack:2.2,variantChance:.5,variantBonusXp:.5}),
  // 지옥: every eligible field enemy rolls a variant; enemies hit harder, attack faster (enemyHaste) and move faster (enemySpeed).
  hell:Object.assign({},normalPve,{attack:1,enemyAttack:2.6,enemyHaste:.4,enemySpeed:1.25,variantChance:1,variantBonusXp:.5}),
};
function normalizeDifficulty(value) {
  if (value==='easy'||value==='super-hard'||value==='hell') return value;
  return value==='hard'||value===true?'hard':'normal';
}
function stats(level,owned,difficulty,pvp=false,metaArg,breakdown=false) {
  const profile=pvp?BASE_RULES:PVE_DIFFICULTIES[normalizeDifficulty(difficulty)];
  const mod=modifiers(owned);
  const meta=pvp?null:getMeta(owned,metaArg);
  const legacyBase=pvp||(meta&&meta.enabled===false);
  const baseHp=legacyBase?100:PLAYER_BASE.hp;
  const baseDamage=legacyBase?15:PLAYER_BASE.damage;
  const flatHp=meta&&meta.enabled?meta.flatHp||0:0;
  const flatDamage=meta&&meta.enabled?meta.flatDamage||0:0;
  const gainedLevels=Math.max(0,(level||1)-1);
  const levelHp=PLAYER_BASE.hpPerLevel*gainedLevels*(pvp?1:mod.statScale);
  const levelDamage=PLAYER_BASE.damagePerLevel*gainedLevels*(pvp?1:mod.statScale);
  const hpmax=Math.max(1,Math.round((baseHp+flatHp+levelHp)*mod.hpScale*profile.playerHp));
  const damage=(baseDamage+flatDamage+levelDamage)*profile.attack;
  if (breakdown) return {
    hpmax, damage,
    hpParts:{base:baseHp, add:flatHp+levelHp, multiplier:mod.hpScale*profile.playerHp},
    damageParts:{base:baseDamage, add:flatDamage+levelDamage, multiplier:profile.attack},
  };
  return {hpmax, damage};
}
function incomingDamageScale(p) {
  const mod=modifiers(p.augments);
  if (!mod.own.ironOrbit) return mod.damageTaken;
  const skill=p.combatState||p.skillState||{};
  const blades=1+Number(mod.doubleEdge)+mod.extraBlades+2*Number(mod.guardians)
    +Number(!!skill.twin)+Number(!!(skill.giant&&mod.own.xW01))
    +(mod.own.nebula&&skill.nebula?AUGMENT_VALS.nebula.count:0)
    +(mod.own.kingsMarch&&skill.kingsMarch?AUGMENT_VALS.kingsMarch.count:0)
    +Number(!!(mod.own.rainbowKing&&skill.giantRainbow));
  return mod.damageTaken*Math.max(0,1-blades*AUGMENT_VALS.ironOrbit.reduction);
}
function resolveDamage(p,amount,now,brinkUntil=0) {
  let shield=p.shieldUntil>now ? p.shield || 0 : 0;
  if (p.hp<=0 || p.invulnerableUntil>now || p.choosingAugment) return {hp:p.hp,shield,reviveUsed:!!p.reviveUsed,invulnerableUntil:p.invulnerableUntil || 0};
  amount=Math.round(amount*incomingDamageScale(p));
  // A shield takes the whole hit that breaks it: no overflow reaches health.
  const absorbed=shield>0?amount:0; shield=Math.max(0,shield-amount);
  let hp=p.hp-(amount-absorbed), reviveUsed=!!p.reviveUsed, invulnerableUntil=p.invulnerableUntil || 0;
  let reviveHealAt;
  if (hp<=0 && brinkUntil>now) return {hp:1,shield,reviveUsed,invulnerableUntil:brinkUntil};
  if (hp<=0 && modifiers(p.augments).own.originRevive && !p.originReviveUsed) {
    hp=Math.max(1,Math.round((p.hpmax||PLAYER_BASE.hp)*AUGMENT_VALS.originRevive.heal));
    return {hp,shield,reviveUsed,invulnerableUntil,originReviveUsed:true};
  }
  if (hp<=0 && p.meta && p.meta.enabled && p.meta.lastStandRank>0 && !p.metaLastStandUsed) {
    hp=Math.max(1,Math.round((p.hpmax||PLAYER_BASE.hp)*p.meta.lastStandHealPct));
    invulnerableUntil=Math.max(invulnerableUntil,now+p.meta.lastStandInvulnMs);
    return {hp,shield,reviveUsed,invulnerableUntil,metaLastStandUsed:true,lastStandTriggeredAt:now};
  }
  if (hp<=0 && modifiers(p.augments).immortal && !reviveUsed) {hp=1;reviveUsed=true;invulnerableUntil=now+AUGMENT_VALS.immortal.invulnerableMs;reviveHealAt=now+AUGMENT_VALS.immortal.invulnerableMs;}
  // 불사: after the 5s invulnerability the arena heals 30% (see applyAttackOutcome).
  return reviveHealAt?{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil,reviveHealAt}:{hp:Math.max(0,hp),shield,reviveUsed,invulnerableUntil};
}
// PvE solo arena is a 2400x2400 square (was 4400); PvP stays 6000x6000.
const PVE_WORLD_LIMIT=1200,PVP_WORLD_LIMIT=3000;
function worldLimit(mode) {return mode==='pvp'?PVP_WORLD_LIMIT:PVE_WORLD_LIMIT;}
function dashReach(x,y,dx,dy,mode,max,r=25) {
  const edge=worldLimit(mode)-r;
  const wallX=dx>0?(edge-x)/dx:dx<0?(-edge-x)/dx:Infinity,wallY=dy>0?(edge-y)/dy:dy<0?(-edge-y)/dy:Infinity;
  return Math.max(0,Math.min(max,wallX,wallY));
}
function giantEvoStacks(owned,lv,baseLv) {
  const v=AUGMENT_VALS.giantEvolution;
  if (!(owned||[]).includes('giantEvolution')) return 0;
  const stTier=synergyTier(owned,'stacking');
  const rate=stTier>=9?1.0:stTier>=6?0.5:stTier>=4?0.3:stTier>=2?0.15:0;
  const capMult=stTier>=9?2.0:stTier>=6?1.3:1;
  const maxS=Math.max(1,Math.round(v.maxStacks*capMult));
  const raw=Math.max(0,(lv||1)-(Number.isFinite(baseLv)?baseLv:(lv||1)));
  return Math.min(maxS,Math.floor(raw*(1+rate)+1e-9));
}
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
// One PvE threat step before the first boss. 50 s until 2026-12-01; playtesters found
// runs too long, so 35 s. Later boss intervals stretch to 40/45/50 s so the fixed
// augment targets per boss (8/16/25/35) arrive about every 22 s instead of every 17 s.
const PVE_WAVE_MS = 35000;
function pveWaveMs(threat){
  const t=Number(threat)||1;
  return t<=8?35000:t<=13?40000:t<=18?45000:50000;
}
function threatStartMs(threat){
  let ms=0;
  for (let t=1;t<threat;t++) ms+=pveWaveMs(t);
  return ms;
}
function levelToThreat(lv){
  return Math.max(1,Math.ceil((Number(lv)||1)/2));
}
function timeToThreat(elapsedMs){
  const ms=Math.max(0,Number(elapsedMs)||0);
  let t=1,start=0;
  while (t<1000) {
    const next=start+pveWaveMs(t);
    if (ms<next) break;
    start=next;
    t++;
  }
  return t;
}
// 전리품 무기: 정예가 떨어뜨리는 무기. 주우면 durationMs 동안 내 주위를 돌며 베고, 적 탄은 막지 못한다.
const LOOT_WEAPON={dropChance:.12,durationMs:25000,max:4,power:.4,orbit:150,speed:2.4};
const LOOT_WEAPON_OF={duelist:'duelist',bladedancer:'bladedancer',sabreSentinel:'sabreSentinel',clockJudge:'clockJudge',
  smith:'smith',scrapper:'scrapper',scrapCaptain:'scrapCaptain',gateMarshal:'gateMarshal',plateStriker:'plateStriker',rubbleGuard:'rubbleGuard',railRavager:'railRavager',
  warden:'warden',slagWarden:'slagWarden',ventKeeper:'ventKeeper',valveKnight:'valveKnight',bogroot:'bogroot',
  galeHunter:'galeHunter',windCaller:'windCaller',echoDrummer:'echoDrummer',mortarHermit:'mortarHermit',gardener:'gardener',rootBinder:'rootBinder',
  alchemist:'alchemist',sporeShepherd:'sporeShepherd'};
// 무기별 궤도 검 크기 [폭, 길이]. 서버 기본 상한(폭 60, 길이 120) 안에 둔다.
const LOOT_WEAPON_SIZE={duelist:[30,100],bladedancer:[34,92],sabreSentinel:[36,92],clockJudge:[40,112],hammer:[48,96],axe:[54,120],spear:[22,120],clockhand:[26,120],
  smith:[44,104],scrapper:[36,108],gateMarshal:[44,114],plateStriker:[44,104],warden:[40,114],slagWarden:[44,114],ventKeeper:[44,114],bogroot:[44,114],galeHunter:[32,118],echoDrummer:[32,110],mortarHermit:[36,108],
  gardener:[32,118],alchemist:[36,114],sporeShepherd:[36,114],scrapCaptain:[40,114],valveKnight:[44,114],rootBinder:[32,118],windCaller:[32,118],rubbleGuard:[44,106],railRavager:[44,114]};
function lootWeaponOf(type){return LOOT_WEAPON_OF[type]||'spear';}
// 궤도 검 id의 종류 이름(sk-<kind>-n). 예: hammer -> lootHammer.
function lootBladeKind(weapon){return 'loot'+weapon.charAt(0).toUpperCase()+weapon.slice(1);}
// 프리즘 부메랑: the two colours of one throw, read the same way by the client and the server.
function prismBoomerangColors(turn){
  const n=Math.abs(Math.floor(turn||0)),a=n%6;
  return [a,(a+1+Math.floor(n/6)%5)%6];
}
const FAN_SPREAD_BLADE=/^(?:(?:main|twin|back)$|(?:storm|guard)-\d+$|sk-(?:giantBack|giantRainbow|rainbow|nebula|kingsMarch|scabbard|lingerTwin|growTwin|myriad|reverseTwin|holyCross|diceBlade|soulSword|rpsDagger|chorus|cloneBug|mergedTurret|chaosTwin|splitSword)-\d+$)/;
module.exports={LOOT_WEAPON,LOOT_WEAPON_SIZE,lootWeaponOf,lootBladeKind,META,ORIGIN_BLESSINGS,rollOriginBlessings,isOriginAttackSkill,FAN_SPREAD_BLADE,prismBoomerangColors,PLAYER_BASE,holdBreathLength,OFFER_TOTAL,OFFER_MAX_SKILLS,GAMBLER_HIDDEN_ID,setExtras,SYNERGIES,SYNERGY_MAP,SYNERGY_TAGS,synergiesOf,synergyCounts,synergyTier,activeSynergies,synergyOfferWeight,available,acquireAbility,offerOptionAvailable,TIER_TARGET,BOSS_TARGET,LEVEL_XP_TABLE,AUGMENT_VALS,bowlingBallActive,worldLimit,dashReach,giantEvoStacks,hpCap,specFor:BOOK.specFor,CODES:BOOK.CODES,MOVERS,CAPS,stackMax,CHARGE,chargeDestination,chargeTelegraph,PVP_STEALTH_MS,PVP_EXIT_COOLDOWN_MS,BOSS_BUFF_MS,BOSS_SHIELD_MS,BOSS_PVE_FREE_MS,PVE_WAVE_MS,levelToThreat,timeToThreat,pveWaveMs,threatStartMs,TREES,TIERS,TIER_ODDS,BOSS_ODDS,tierOdds,nextPity,AUGMENTS,SKILLS,DEFAULT_SKILLS,SKILL_UPGRADE_MAX,skillUpgradeMax,upgradeTargets,skillUpgrades,SKILL_CAP,SPELL_CAP,baseSpellCap,spellCap,LEARN_PREFIX,RETIRED,skillCap,learnedSkills,validSkills,SPELLS,DEFAULT_SPELLS,validSpells,kitOf,lostSkillOf,rollOffer,tutorialOffer,rerollOffer,rank,levelForXp,xpForLevel,levelRewards,PICKUP_COUNT,rollPickupXp,offerCount,canChoose,modifiers,stats,resolveDamage,BASE_RULES,PVE_DIFFICULTIES,normalizeDifficulty,incomingDamageScale,COMBOS:BOOK.COMBOS};
