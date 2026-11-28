// Shared (browser + backend) data for the expansion skills, spells and
// augments from AUGMENT.md. Plain CommonJS: no spread, no for...of, no rest
// destructuring, so the production build adds no Babel helpers.
//
// Effect vocabulary (`fx`), read by the server skill engine
// (backend/src/game/skillEngine.js):
//   hit    shape circle|line|cone at self|front|point, delay ms, power ×A,
//          ticks/every for damage over time, status {slow:[factor,ms],
//          root:ms, stun:ms, burn:[power,ms], bleed:[power,ms]}, pull,
//          push, low:[hpFraction,bonusPower], angle (radians offset),
//          follow (moves with the caster), last (ms the zone is drawn/lives)
//   shield pct of max health for ms      heal pct      hot pct per s, ticks
//   guard  dr (damage reduction) for ms  parry block window + counter power
//   buff   dmg bonus for ms (lifesteal optional)        cost pct of current hp
//   shots  destroy enemy projectiles within r for ms (max)
//   undying ms   anchor ms (lethal save)   decoy ms r   wall len ms
//   record ms (heal back a share of damage taken)
// Client-only parts: `move` (dash|blink|nearest|turret|anchor|rewind|gate),
// `speed` [mult,ms], `phase` ms, `spin` [mult,ms], `blades` (orbiting swords),
// `recast` window ms. Numbers follow AUGMENT.md section 5-9, with the red-team
// fixes from section 2.3 (E10 retreats along the move direction, W02/W07
// guard all around, Q07/Q12/D05 hit boxes are wider).
const R=Math.PI/180;
function hit(o){o.t='hit';return o;}

const NEW_SKILLS = [
  // Q: precise strikes
  {id:'crescent',code:'Q04',line:'Q',name:'초승달 베기',cooldown:4500,duration:0,description:'앞쪽으로 커다란 초승달 검기를 휘둘러 공격력의 140% 피해를 준다 · 사거리 440, 맞은 적은 2초 동안 50% 느려진다.',
    fx:[hit({shape:'cone',at:'self',len:440,spread:100*R,power:1.4,status:{slow:[.5,2000]}})]},
  {id:'crossScar',code:'Q05',line:'Q',name:'십자 검흔',cooldown:3500,charges:3,duration:0,description:'가까운 적을 향해 X자 검흔을 긋는다 · 최대 3회 충전, 3.5초마다 1회 회복. 각 줄은 공격력의 110% 피해를 주고, 교차점에서 두 줄을 맞은 적은 1초 기절한다.',
    fx:[hit({shape:'line',at:'self',len:280,w:60,off:81,side:99,angle:-45*R,power:1.1}),hit({shape:'line',at:'self',len:280,w:60,off:81,side:-99,angle:45*R,power:1.1})]},
  {id:'needleRain',code:'Q07',line:'Q',name:'바늘비',cooldown:4000,charges:3,duration:500,description:'0.5초 동안 작은 검 5개를 연달아 쏜다 · 검마다 공격력의 50% 피해를 주고 적을 밀쳐낸다. 최대 3회 충전, 4초마다 1회 회복.',
    fx:[-2,-1,0,1,2].map(function(k,i){return hit({shape:'line',at:'self',len:420,w:44,angle:k*6*R,delay:i*100,power:.5,push:420,tag:'needle'+i});})},
  {id:'iaido',code:'Q08',line:'Q',name:'발도',cooldown:8000,duration:600,description:'제자리에서 0.6초 동안 준비한 뒤 앞쪽을 크게 벤다 · 공격력의 500% 피해, 맞은 적은 3초 기절. 대기시간 8초.',
    speed:[0,600],fx:[hit({shape:'line',at:'self',len:320,w:110,delay:600,power:5,status:{stun:3000},warn:true})]},
  {id:'sawThrow',code:'Q10',line:'Q',name:'톱날 투척',cooldown:9000,duration:1500,description:'앞으로 톱날을 던진다 · 적에게 닿거나 300만큼 날아가면 그 자리에 1.2초 머문다. 0.3초마다 공격력의 70% 피해를 4번 주고, 닿은 적은 70% 느려진다.',
    fx:[hit({shape:'circle',at:'self',r:70,flight:{range:300,speed:900},ticks:4,every:300,power:.7,status:{slow:[.3,350]},tag:'saw'})]},
  // W: defence and blade buffs
  {id:'parryStance',code:'W02',line:'W',name:'받아치기',cooldown:9000,duration:1000,description:'1초 동안 받는 피해가 90% 줄어든다 · 처음 0.5초 동안 받는 모든 공격마다 주변 적에게 공격력의 120%로 반격한다.',
    fx:[{t:'guard',dr:.9,ms:1000},{t:'parry',ms:500,power:1.2,r:150}]},
  {id:'swordWall',code:'W08',line:'W',name:'검벽',cooldown:16000,duration:3000,description:'앞쪽에 바람처럼 일렁이는 검의 장벽을 3초 동안 세운다 · 벽에 닿은 적은 공격력의 80% 피해를 입고 멀리 밀려난다(같은 적은 0.5초에 한 번). 적 투사체도 막아 준다(반사가 있으면 되돌아가고, 반짝이는 파편이 있으면 파편이 튄다). 보스는 지나오지만 피해는 받는다. 몰려오는 적과 원거리 공격을 한꺼번에 끊을 때 쓴다.',
    fx:[{t:'wall',off:120,len:240,ms:3000,power:.8,push:620}]},
];
const NEW_SPELLS = [
  {id:'mirrorShield',code:'W07',line:'D',name:'거울 방패',cooldown:13000,duration:2000,description:'2초 동안 내 주변으로 날아오는 적의 투사체를 최대 4개까지 지워 준다. 원거리 적이 많을 때 쓴다.',
    fx:[{t:'shots',r:120,ms:2000,max:4}]},
  {id:'bladeVeil',code:'W03',line:'D',name:'검막',cooldown:12000,duration:4000,description:'4초 동안 최대 체력의 18%만큼 피해를 대신 막아 주는 보호막을 두르고, 그동안 검이 15% 더 빨리 돈다.',
    spin:[1.15,4000],fx:[{t:'shield',pct:.18,ms:4000,src:'veil'}]},
  {id:'decoy',code:'D04',line:'D',name:'미끼',cooldown:20000,duration:2500,description:'2.5초 동안 그 자리에 미끼를 둔다. 주변의 일반 적은 나 대신 미끼를 쫓아간다(보스는 속지 않음).',fx:[{t:'decoy',ms:2500,r:220}]},
  {id:'markShot',code:'D05',line:'D',name:'눈표',cooldown:18000,duration:0,description:'앞쪽으로 표식 화살을 쏜다. 처음 맞은 적은 공격력의 60% 피해를 입고 1.5초 동안 40% 느려진다. 3초 안에 다시 누르면 그 적 앞까지 돌진한다.',
    recast:3000,fx:[hit({shape:'line',at:'self',len:500,w:60,power:.6,first:true,status:{slow:[.6,1500]},mark:{ms:3000,tag:'eye'}})]},
  {id:'anchor',code:'D06',line:'D',name:'귀환 닻',cooldown:20000,duration:4000,description:'그 자리에 닻을 내리고 앞으로 짧게 순간 이동한다. 4초 안에 다시 누르면 닻 위치로 돌아온다. 들어갔다 빠지기용.',
    move:{kind:'blink',dist:180},recast:4000,fx:[]},
  {id:'warBanner',code:'D10',line:'D',name:'전투 깃발',cooldown:25000,duration:5000,description:'5초 동안 깃발을 꽂는다. 깃발 주변(반경 200)에 있으면 주는 피해와 이동 속도가 15%씩 오른다.',banner:{r:200,ms:5000},fx:[{t:'banner',r:200,ms:5000,dmg:.15}]},
  {id:'twinGate',code:'D12',line:'D',name:'쌍문',cooldown:30000,duration:6000,description:'지금 위치와 앞쪽에 문 두 개를 6초 동안 연다. 문에 닿으면 반대쪽 문으로 이동한다(한 번 쓰면 3초 뒤 다시 사용 가능).',move:{kind:'gate',dist:320,ms:6000},fx:[]},
  {id:'bloodFuel',code:'F07',line:'F',name:'피의 연료',cooldown:24000,duration:6000,description:'6초 동안 직접 주는 피해가 10% 오르고, 준 피해의 15%만큼 체력을 회복한다.',fx:[{t:'buff',dmg:.1,ms:6000,steal:.15}]},
  {id:'freezeWave',code:'F08',line:'F',name:'동결 파동',cooldown:24000,duration:0,description:'주변(반경 260) 적을 0.75초 동안 얼려 움직이지 못하게 하고, 그 뒤 2초 동안 45% 느리게 만든다.',
    fx:[hit({shape:'circle',at:'self',r:260,power:0,status:{root:750,slow:[.55,2750]},tag:'freeze'})]},
  {id:'oath',code:'F09',line:'F',name:'불굴의 맹세',cooldown:30000,duration:1000,description:'1초 동안 어떤 공격을 받아도 체력이 1 아래로 내려가지 않는다. 죽기 직전의 순간에 쓴다.',fx:[{t:'undying',ms:1000}]},
  {id:'emberBloom',code:'F10',line:'F',name:'잿불 꽃',cooldown:24000,duration:0,description:'주변(반경 250)에 불꽃을 터뜨려 공격력의 160% 피해를 주고, 3초 동안 불태워 매초 35% 피해를 준다.',
    fx:[hit({shape:'circle',at:'self',r:250,power:1.6,status:{burn:[.35,3000]},tag:'ember'})]},
  {id:'lifeAnchor',code:'F11',line:'F',name:'생명의 닻',cooldown:34000,duration:6000,description:'6초 동안 생명의 닻을 내린다. 그 사이에 죽을 피해를 받으면 닻 위치로 돌아가 최대 체력 20%로 살아나고, 0.5초 동안 무적이 된다.',fx:[{t:'anchor',ms:6000}]},
  {id:'secondDawn',code:'F12',line:'F',name:'두 번째 새벽',cooldown:40000,duration:4000,description:'즉시 최대 체력의 20%를 회복하고, 20% 보호막(4초)을 얻으며, 걸려 있던 둔화를 풀고, 4초 동안 이동 속도가 20% 오른다.',
    speed:[1.2,4000],cleanse:300,fx:[{t:'heal',pct:.2},{t:'shield',pct:.2,ms:4000,src:'dawn'}]},
];
// Codes of the original 16 abilities, for exclusive augments.
const CODES={Q01:'reverse',Q02:'thrust',Q03:'boomerang',W01:'giant',E01:'accel',E02:'dash',R01:'twinBlade',R02:'turret',R03:'slam',
  D01:'blink',D02:'ghost',D03:'smite',F01:'heal',F02:'barrier',F03:'exhaust',F04:'ignite'};
NEW_SKILLS.concat(NEW_SPELLS).forEach(function(s){CODES[s.code]=s.id;});
const byCode=function(code){return CODES[code];};

// Exclusive augments. `patch` edits the skill's fx/spec (applied by specFor);
// anything else is a named hook the engine checks by id.
function X(code,name,tier,description,extra){
  const a={id:'x'+code,code:'X-'+code,tree:'skill',name:name,tier:tier,requires:byCode(code),exclusive:true,description:description};
  if (extra) Object.keys(extra).forEach(function(k){a[k]=extra[k];});
  return a;
}
const EXCLUSIVE = [
  X('Q01','역회전 잔상','gold','역회전 베기가 끝나면 잔상 검이 한 바퀴 더 돌아 주변 적에게 공격력의 80% 피해를 준다.'),
  X('Q02','꿰맨 상처','gold','찌르기의 끝부분(앞쪽 30%)으로 맞힌 적은 3초 동안 피를 흘려 매초 공격력의 45% 피해를 받는다.'),
  X('Q03','손끝 조종','gold','돌아오는 부메랑이 적을 맞힐 때마다 부메랑 대기시간이 0.25초 줄어든다(한 번 던질 때 최대 1초).'),
  X('Q04','이지러진 달','silver','초승달 베기 양 끝에서 뒤쪽으로 작은 검풍 두 개가 함께 나가 각각 공격력의 60% 피해를 준다. 등 뒤의 적도 함께 벤다.',{patch:{addFx:[hit({shape:'cone',at:'self',len:150,spread:40*R,angle:Math.PI-55*R,power:.6,tag:'wane'}),hit({shape:'cone',at:'self',len:150,spread:40*R,angle:-Math.PI+55*R,power:.6,tag:'wane'})]}}),
  X('Q05','정확한 교점','gold','십자 검흔의 교차점에 맞은 적은 기절이 0.6초 더 이어져 총 1.6초 동안 움직이지 못한다.'),
  X('Q07','마지막 바늘','gold','바늘비의 마지막 5번째 검이 공격력의 150% 피해를 준다. 앞의 4개 중 3개 이상 맞은 적은 0.5초 기절한다.',{patch:{setTag:{needle4:{power:1.5}}}}),
  {id:'horizon',code:'X-Q08-H',tree:'skill',name:'지평선 절단',tier:'gold',requires:'iaido',exclusive:true,description:'발도의 검선이 600까지 길어지고 폭이 120으로 넓어진다 · 피해 500%와 3초 기절은 그대로 적용한다.',patch:{setT:{hit:{len:600,w:120}}}},
  X('Q08','납도','gold','발도로 적을 맞히면 2초 안에 한 번 더 눌러 같은 길을 공격력의 150%로 다시 벨 수 있다.',{patch:{recast:2000}}),
  X('Q10','이빨의 왕','prismatic','톱날이 사라질 때 머물던 자리에서 폭발하여 주변 적에게 공격력의 180% 피해를 준다.'),
  X('W01','거인의 뒷날','gold','거대 검을 쓰는 동안 반대편에 조금 작은 검(길이 70%)이 하나 더 생겨 공격력의 65% 피해를 준다.'),
  X('W02','완벽한 박자','gold','받아치기의 반격이 공격력의 240%로 강해지고, 반격 맞은 적은 1초 동안 40% 느려진다.',{patch:{setT:{parry:{power:2.4,slow:[.6,1000]}}}}),
  X('W03','깨지는 칼집','silver','검막 보호막이 적의 공격으로 깨지면 파편이 터져 주변 적에게 공격력의 100% 피해를 준다.'),
  X('W07','오목 거울','prismatic','거울 방패가 투사체를 하나 지울 때마다 가까운 적에게 공격력의 80% 피해를 돌려준다.'),
  X('W08','문 있는 검벽','gold','검벽을 세운 뒤 3초 안에 다시 누르면 벽을 거두면서 벽 앞뒤로 공격력의 120% 피해를 준다.',{patch:{recast:3000}}),
  X('E01','삼박자 가속','gold','회전 가속 중 서로 다른 적 3명을 맞히면 가속이 0.8초 더 이어진다(한 번만).'),
  X('E02','급정거','gold','돌진 베기가 끝난 자리 주변에 공격력의 100% 피해를 주고 1초 동안 40% 느리게 만든다.'),
  X('R01','엇박 쌍검','gold','쌍검의 추가 검이 반대 방향으로 돌고, 적을 처음 맞힐 때 150% 피해를 준다.'),
  X('R02','회수 명령','gold','검 포탑 스킬을 다시 누르면 포탑이 나에게 날아오며 지나는 길의 적에게 공격력의 140% 피해를 준다.'),
  X('R03','중심 타격','gold','내려찍기의 한가운데(반경 70) 맞은 적은 피해를 60% 더 받는다.'),
  X('D01','접힌 출발점','gold','점멸로 떠난 자리에 1초 동안 검 흔적이 남아, 닿은 적에게 공격력의 100% 피해를 준다.'),
  X('D02','긴 보폭','silver','유체화 지속시간이 1.2초 늘어난다.'),
  X('D03','정밀 강타','gold','강타가 체력 40% 이하인 적에게 피해를 40% 더 준다. 강타로 적을 처치하면 대기시간 3초를 돌려받는다.'),
  X('D04','가짜의 최후','gold','미끼가 사라질 때 폭발하여 주변 적에게 공격력의 180% 피해를 주고 1초 동안 30% 느리게 만든다.',{patch:{addFx:[hit({shape:'circle',at:'self',r:180,delay:2500,power:1.8,status:{slow:[.7,1000]},tag:'fake'})]}}),
  X('D05','눈길 개척','gold','눈표로 돌진한 길에 2초 동안 냉기가 남아, 그 위의 적이 40% 느려진다.'),
  X('D06','닻의 파문','gold','귀환 닻으로 돌아올 때 닻 주변 적에게 공격력의 160% 피해를 준다.'),
  X('D10','들고 가는 깃발','prismatic','전투 깃발이 한 자리에 꽂히지 않고 나를 따라다닌다.',{patch:{follow:true}}),
  X('D12','문지기','prismatic','쌍문 근처에 적이 처음 다가오면 공격력의 120% 피해를 준다.'),
  X('F01','남겨 둔 약','silver','회복으로 최대 체력을 넘친 양의 절반을 3초 보호막으로 바꾼다(최대 최대 체력의 12%).'),
  X('F02','방벽 파편','gold','방벽 보호막이 적의 공격으로 깨지면 가까운 적 4명에게 공격력의 80% 피해를 준다.'),
  X('F03','탈진 고리','gold','탈진에 걸린 적 주변에 2초 동안 장판이 생겨, 근처의 다른 적도 35% 느려진다.'),
  X('F04','재점화','gold','점화로 불타는 적을 3번 베면 불꽃이 터져 공격력의 100% 피해를 준다.'),
  X('F07','불완전 연소','gold','피의 연료 지속시간이 1초 늘어난다.',{patch:{setT:{buff:{ms:7000}}}}),
  X('F08','빙판 깨기','gold','동결 파동에 얼어붙은 적을 처음 검으로 벨 때 공격력의 120% 피해를 더 준다.'),
  X('F09','맹세의 값','prismatic','불굴의 맹세로 죽음을 버텨 냈다면, 맹세가 끝날 때 최대 체력의 12%를 회복한다.'),
  X('F10','잿불 번식','gold','잿불 꽃의 화상으로 죽은 적의 불이 주변 적 2명에게 옮겨붙는다.'),
  X('F11','튼튼한 닻줄','prismatic','생명의 닻으로 살아난 뒤 2초 동안 최대 체력 15% 보호막을 얻는다.'),
  X('F12','동틀 무렵','prismatic','두 번째 새벽의 보호막이 끝까지 남아 있으면, 남은 양의 절반만큼 체력을 회복한다(최대 10%).'),
];
function C(n,name,tier,a,b,description){return {id:'combo'+n,code:'C-'+(n<10?'0':'')+n,tree:'skill',name:name,tier:tier,requiresAll:[byCode(a),byCode(b)],exclusive:true,description:description};}
const COMBOS = [
  C(1,'역방향 초승달','gold','Q01','Q04','역회전 베기를 쓴 뒤 1초 안에 초승달 베기를 쓰면 반대쪽(뒤)에도 초승달이 하나 더 나가 공격력의 100% 피해를 준다.'),
  C(2,'성벽 포대','gold','W08','R02','내 검 포탑이 검벽 가까이 있으면 포탑의 검이 25% 길어진다.'),
  C(5,'눈표 처형식','gold','D05','Q02','눈표로 돌진한 뒤 1초 안에 찌르기로 그 적을 맞히면 공격력의 120% 피해를 더 준다.'),
  C(11,'닻에 맺힌 서리','prismatic','D06','F08','동결 파동이 내 위치뿐 아니라 귀환 닻 위치에서도 함께 퍼진다.'),
];
function U(id,code,name,tier,tree,description,extra){const a={id:id,code:code,tree:tree,name:name,tier:tier,description:description};if(extra)Object.keys(extra).forEach(function(k){a[k]=extra[k];});return a;}
const COMMONS = [
  U('frostMail','U-G14','서리 갑주','gold','resolve','14초마다 3초 동안 서리 갑주가 자동으로 켜진다 · 최대 체력의 12% 보호막을 얻고 반경 150의 적을 35% 느리게 만든다.'),
  U('bloodSeal','U-G13','혈인','gold','resolve','6초마다 가까운 적 하나에게 4초 동안 핏빛 표식을 남긴다 · 표식이 남은 적을 검으로 베면 공격력의 120% 추가 피해를 주고 최대 체력의 4%를 회복한다.'),
  U('sheath','U-S02','검집의 여유','silver','resolve','3초 동안 스킬을 쓰지 않고 버티면 최대 체력 6% 보호막을 3초 동안 얻는다(6초에 한 번).'),
  U('outStep','U-S03','바깥 걸음','silver','lance','검으로 적을 맞히면 1초 동안 이동 속도가 12% 빨라진다(2초에 한 번).'),
  U('toughen','U-S04','아픈 만큼 단단하게','silver','resolve','피해를 받으면 2초 동안 받는 피해가 8% 줄어든다(5초에 한 번).'),
  U('kindling','U-S05','마른 장작','silver','storm','같은 적을 4번 베면 그 적이 3초 동안 불타며 매초 공격력의 20% 피해를 받는다.'),
  U('frostlet','U-S06','작은 서리','silver','storm','2초마다 다음 검 적중이 차가워져, 맞은 적이 0.8초 동안 20% 느려진다.'),
  U('glance','U-S08','빗겨 맞히기','silver','resolve','검의 안쪽(손잡이 쪽)으로 적을 맞히면 최대 체력 4% 보호막을 2초 동안 얻는다(4초에 한 번).'),
  U('tidy','U-S09','빠른 수습','silver','resolve','8초마다 최대 체력의 2%를 자동으로 회복한다.'),
  U('balance','U-S11','무게 중심','silver','titan','적을 밀치거나 끌어당긴 뒤 다음 검 적중이 공격력의 40% 피해를 더 준다(2초에 한 번).'),
  U('smallWin','U-S12','작은 승리','silver','resolve','적을 15명 처치할 때마다 체력을 5 회복한다(최대 10번).'),
  U('heatLeft','U-G02','남겨진 열기','gold','lance','돌진이나 순간 이동이 끝난 자리에서 0.5초 뒤 열기가 터져 주변 적에게 공격력의 100% 피해를 준다(2초에 한 번). 이동 스킬이 있어야 나온다.',{needsMove:true}),
  U('scarCollector','U-G03','상처 수집가','gold','resolve','불타거나 피 흘리는 적을 처치하면 최대 체력의 3%를 회복한다.'),
  U('fillGap','U-G05','빈틈 채우기','gold','resolve','서로 다른 QWER 스킬 두 개를 2초 안에 이어 쓰면 최대 체력 8% 보호막을 3초 동안 얻는다(6초에 한 번).'),
  U('spoilsOrb','U-G06','흩어진 전리품','gold','resolve','적을 처치할 때마다 최대 체력의 2%를 회복한다(1초에 최대 2번).'),
  U('tipWatch','U-G07','끝을 보는 자','gold','lance','검 끝으로 적을 5번 맞힐 때마다 4초 안에 쓰는 다음 스킬의 피해가 35% 늘어난다.'),
  U('escape','U-G08','피할 자리','gold','resolve','체력이 35% 아래로 떨어지면 주변 적을 밀어내고 크게(70%) 느리게 만든다. 탈출할 틈을 준다(20초에 한 번).'),
  U('turnEconomy','U-G10','회전의 경제','gold','storm','서로 다른 적 5명을 베면, 대기시간이 가장 많이 남은 QWER 스킬의 대기시간이 1초 줄어든다(4초에 한 번).'),
  U('shards','U-G11','반짝이는 파편','gold','storm','적 투사체가 검이나 검벽에 닿으면 파편이 튀어 가까운 적 2명에게 공격력의 80% 피해를 준다. 투사체를 막아 주지는 않는다(투사체 하나당 한 번).'),
  U('crisisSplit','U-G12','위기 분할','gold','resolve','한 번에 최대 체력의 15% 이상 큰 피해를 받으면 그중 25%를 막아 준다(8초에 한 번).'),
  U('echoArt','U-P01','메아리 검술','prismatic','storm','8초마다, 다음에 쓰는 공격 스킬이 0.6초 뒤 같은 자리에서 45% 위력으로 한 번 더 터진다.'),
  U('nebula','U-P02','칼날 성운','prismatic','storm','검으로 8번 맞힐 때마다 3초 동안 작은 위성 검 2개가 내 주위를 돌며 공격력의 45% 피해를 준다.'),
  U('healToHarm','U-P03','회복의 반대편','prismatic','resolve','체력을 회복한 뒤 다음 검 적중에 공격력의 250% 피해가 더해진다(5초에 한 번).'),
  U('weakSpot','U-P04','선명한 약점','prismatic','lance','검 적중이 15% 확률로 치명타(피해 1.5배)가 된다. 치명타를 맞은 적은 3초 동안 모든 피해를 15% 더 받는다.'),
  U('doom','U-P07','지연된 파국','prismatic','titan','10초마다, 다음에 처치한 적의 자리에서 1초 뒤 큰 폭발이 일어나 주변에 공격력의 350% 피해를 준다.'),
  U('fourBreaths','U-P08','네 가지 호흡','prismatic','storm','장착한 QWER 4개를 6초 안에 모두 쓰면, 대기시간이 가장 많이 남은 스킬의 남은 시간이 40% 줄어든다(12초에 한 번).'),
];
// Former skills that now work as augments. `preview` is the Lab card sketch;
// the server skill engine owns the real effect (castHooks / periodic hooks).
const MOVED = [
  U('thornCloak','U-G15','가시 외투','gold','resolve','나를 때린 가까운 적에게 공격력의 60% 피해를 되돌려 준다(0.5초에 한 번) · 받는 피해도 10% 줄어든다. 적에게 둘러싸여 버틸 때 든든하다.',
    {preview:{fx:[{t:'guard',dr:.1,ms:3000}]}}),
  U('sanctuary','U-G16','수호 성역','gold','resolve','12초마다 발밑에 5초 동안 수호 성역이 저절로 펼쳐진다 · 성역 안에서는 매초 최대 체력의 3%를 회복하고 받는 피해가 15% 줄어든다. 한자리에서 버티는 싸움에 좋다.',
    {preview:{fx:[{t:'sanctum',r:160,ms:5000,heal:.03,dr:.15}]}}),
  U('timeShell','X-F01-T','시간 갑피','gold','resolve','회복을 쓰면 3초 동안 시간을 감아 둔다 · 그동안 잃은 체력의 30%를 끝날 때 되돌려 받는다(최대 체력의 20%까지). 큰 공격이 들어오기 직전에 회복을 쓰면 좋다.',
    {requires:'heal',exclusive:true}),
  U('fortress','X-W01-F','움직이는 성채','prismatic','titan','거대 검을 쓰면 거대 검이 켜져 있는 동안 최대 체력 25% 보호막을 얻고, 검이 30% 더 길어진다. 앞장서서 적진을 밀고 들어갈 때 좋다.',
    {requires:'giant',exclusive:true}),
  U('hookStep','X-E02-H','갈고리 발걸음','gold','lance','돌진 베기가 앞쪽 400 안의 가장 가까운 적을 향해 저절로 방향을 잡는다 · 그 적에게 공격력의 80% 피해를 더 주고, 돌진 무적 시간이 0.4초 늘어난다. 도망가는 적을 확실히 붙잡을 때 쓴다.',
    {requires:'dash',exclusive:true}),
  U('afterimage','X-E02-A','잔영 보법','gold','lance','돌진 베기를 쓰면 출발한 자리에 잔영이 남는다 · 0.6초 뒤 잔영이 주변(반경 100)을 베어 공격력의 100% 피해를 준다. 적 무리를 뚫고 지나갈 때 뒤쪽까지 정리해 준다.',
    {requires:'dash',exclusive:true,preview:{fx:[{t:'hit',shape:'circle',at:'self',r:100,delay:600,power:1,tag:'echo'}]}}),
  U('chainRush','X-E02-C','연쇄 돌입','prismatic','lance','돌진 베기로 적을 맞히면 돌진 베기 대기시간이 바로 돌아와 한 번 더 돌진할 수 있다(4초에 한 번) · 돌진 무적 시간도 0.4초 늘어난다. 적 사이를 연달아 꿰뚫을 때 좋다.',
    {requires:'dash',exclusive:true}),
  U('retreatGust','X-E02-R','후퇴 검풍','gold','lance','돌진 베기가 끝나면 가장 가까운 적(450 안)을 향해 검풍이 저절로 날아가 공격력의 180% 피해를 준다. 치고 빠질 때 조준 없이도 맞힌다.',
    {requires:'dash',exclusive:true,preview:{fx:[{t:'hit',shape:'cone',at:'self',len:300,spread:50*R,delay:260,power:1.8}]}}),
  U('beatWalk','X-E02-B','박자 걷기','silver','lance','돌진 베기를 쓴 뒤 1.2초 동안 검으로 벤 적마다 공격력의 50% 피해가 더해진다(적마다 한 번). 돌진으로 파고든 뒤 바로 휘두를 때 좋다.',
    {requires:'dash',exclusive:true}),
  U('magnetLeap','X-R02-M','자력 도약','gold','titan','검 포탑이 서 있을 때 포탑 스킬을 다시 누르면 포탑 자리로 도약한다 · 착지한 곳 주변(반경 140) 적에게 공격력의 120% 피해를 주고 밀쳐낸다(포탑 하나에 한 번). 포탑으로 적을 모아 두고 뛰어들 때 쓴다.',
    {requires:'turret',exclusive:true,preview:{fx:[{t:'hit',shape:'circle',at:'point',off:160,r:140,delay:400,power:1.2}]}}),
  U('turretWell','X-R02-G','포탑 중력장','gold','titan','검 포탑을 세우면 포탑 자리에 3초 동안 중력 우물이 생긴다 · 주변 적을 포탑 쪽으로 끌어당기고, 끝날 때 폭발해 공격력의 220% 피해를 준다. 포탑 칼날에 적을 모아 준다.',
    {requires:'turret',exclusive:true,preview:{fx:[{t:'hit',shape:'circle',at:'self',r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000},{t:'hit',shape:'circle',at:'self',r:240,delay:3000,power:2.2,tag:'wellEnd'}]}}),
  U('stormTrail','X-D02-S','폭풍의 궤적','gold','storm','유체화하는 동안 지나간 길에 2초 동안 검풍이 남아, 그 위의 적에게 매초 공격력의 90% 피해를 준다. 적 사이를 빠져나가며 길을 깎아 낸다.',
    {requires:'ghost',exclusive:true}),
  U('phoenix','X-Q03-P','불사조 검무','prismatic','storm','부메랑을 던질 때 세 갈래 불꽃 검풍이 함께 날아간다 · 갈래마다 공격력의 150% 피해를 주고, 맞은 적은 3초 동안 불타며 매초 40% 피해를 받는다.',
    {requires:'boomerang',exclusive:true,preview:{fx:[-1,0,1].map(function(k){return hit({shape:'line',at:'self',len:360,w:60,angle:k*20*R,power:1.5,status:{burn:[.4,3000]},tag:'phoenix'});})}}),
  U('bladeRain','U-G17','검우','gold','storm','10초마다 가장 가까운 적(500 안) 자리에 4초 동안 검의 비가 저절로 내린다 · 0.5초마다 반경 180 안의 적에게 공격력의 55% 피해를 주고 40% 느리게 만든다. 몰려드는 적을 늦추며 깎아 낸다.',
    {preview:{fx:[hit({shape:'circle',at:'point',off:220,r:180,delay:300,ticks:8,every:500,power:.55,status:{slow:[.6,700]},tag:'rain',last:4000})]}}),
  U('gravityWell','U-G18','중력 우물','gold','titan','12초마다 가장 가까운 적(500 안) 자리에 3초 동안 중력 우물이 저절로 생긴다 · 주변 적을 가운데로 끌어당기고, 끝날 때 폭발해 공격력의 220% 피해를 준다. 흩어진 적을 한데 모은다.',
    {preview:{fx:[hit({shape:'circle',at:'point',off:220,r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000}),hit({shape:'circle',at:'point',off:220,r:240,delay:3000,power:2.2,tag:'wellEnd'})]}}),
  U('execCircle','U-P09','집행 원','prismatic','titan','12초마다 가장 가까운 적(450 안) 자리에 집행 원이 저절로 그려진다 · 0.9초 뒤 반경 190 안의 적에게 공격력의 420% 피해를 주고, 체력이 30% 이하인 적은 150% 피해를 더 받는다. 강한 적을 마무리할 때 든든하다.',
    {preview:{fx:[hit({shape:'circle',at:'point',off:200,r:190,delay:900,power:4.2,low:[.3,1.5],warn:true})]}}),
  U('timeGarden','U-G19','시간 정원','gold','storm','20초마다 발밑에 5초 동안 시간 정원이 저절로 펼쳐진다 · 안에 있으면 QWER 대기시간이 25% 더 빨리 돌아오고, 안에 들어온 적은 30% 느려진다. 정원 안에서 스킬을 몰아 쓰면 좋다.',
    {preview:{fx:[hit({shape:'circle',at:'self',r:220,ticks:10,every:500,power:0,status:{slow:[.7,600]},tag:'garden',last:5000})]}}),
  U('kingsMarch','U-P10','검왕의 행진','prismatic','storm','18초마다 7초 동안 작은 검 5개가 내 주위를 넓게 돌며, 닿은 적에게 공격력의 65% 피해를 준다. 가만히 있어도 주변을 지켜 준다.',
    {preview:{blades:{count:5,r:230,w:26,h:60,power:.65,ms:7000,speed:1.8},fx:[]}}),
];
function T(id,code,name,description){return {id:id,code:code,tree:'skill',name:name,tier:'transcendent',description:description};}
const TRANSCENDENT = [
  T('rainbowKing','T-01','일곱 빛의 검왕','무지개빛 검 3개가 더 생겨 함께 돈다(길이 80%, 피해 60%). 본체 검으로 7번 맞힐 때마다 주변에 공격력의 160% 파동이 퍼진다.'),
  T('timeSplitter','T-02','시간을 가르는 자','모든 QWER 대기시간이 15% 짧아진다. 공격 스킬을 쓰면 0.6초 뒤 같은 자리에서 70% 위력으로 한 번 더 터진다.'),
  T('endlessDance','T-03','끝나지 않는 검무','서로 다른 QWER 3개를 4초 안에 쓰면 4초 동안 검무 상태가 된다: 검 회전 +60%, 피해 +25%, 그리고 모든 스킬 대기시간 2초 환급.'),
  T('workshopHeart','T-04','무한 공방의 심장','8초마다 작은 검 인형 2개가 3초 동안 나타나 싸운다(공격력의 55%). 검 포탑과 인형의 피해가 35% 늘어난다.'),
  T('causalKnot','T-05','인과의 매듭','한 판에 단 한 번, 죽을 피해를 받으면 3초 전에 있던 자리로 돌아가 최대 체력 35%로 살아나고 1초 동안 무적이 된다.'),
  T('devourerStar','T-06','포식하는 별','2초마다 주변 적 최대 5명을 끌어당기며 공격력의 90% 피해를 준다. 가만히 있어도 적이 빨려 든다.'),
  T('dawnForge','T-07','여명의 용광로','체력을 회복할 때마다 힘을 모아 둔다. 다음 스킬을 쓰면 주변에 공격력의 400% 폭발이 일어난다(2초에 한 번).'),
  T('chaosConcert','T-08','혼돈의 합주','장착한 QWER 4개를 8초 안에 모두 쓰면 6방향으로 검풍(공격력의 100%)이 터지고 최대 체력 20% 보호막을 4초 동안 얻는다(16초에 한 번).'),
];
const NEW_AUGMENTS = EXCLUSIVE.concat(COMBOS,COMMONS,MOVED,TRANSCENDENT);

// The skill spec with the owner's exclusive augments applied. Returns a fresh
// object (never mutates the tables above).
function clone(o){return JSON.parse(JSON.stringify(o));}
const ALL=NEW_SKILLS.concat(NEW_SPELLS);
function specFor(id,owned){
  const base=ALL.find(function(s){return s.id===id;});
  if (!base) return null;
  const spec=clone(base);
  (owned||[]).forEach(function(aid){
    const a=EXCLUSIVE.find(function(x){return x.id===aid&&x.requires===id;});
    if (!a||!a.patch) return;
    const p=a.patch;
    if (p.addFx) spec.fx=spec.fx.concat(clone(p.addFx));
    if (p.setTag) Object.keys(p.setTag).forEach(function(tag){spec.fx.forEach(function(f){if(f.tag===tag)Object.assign(f,p.setTag[tag]);});});
    if (p.setT) Object.keys(p.setT).forEach(function(t){spec.fx.forEach(function(f){if(f.t===t)Object.assign(f,p.setT[t]);});});
    if (p.blades) Object.assign(spec.blades,p.blades);
    ['recast','recasts','follow','after'].forEach(function(k){if(p[k]!==undefined)spec[k]=p[k];});
    if (p.speed===null) delete spec.speed;
  });
  return spec;
}
module.exports={NEW_SKILLS,NEW_SPELLS,NEW_AUGMENTS,EXCLUSIVE,COMBOS,COMMONS,MOVED,TRANSCENDENT,CODES,specFor};
