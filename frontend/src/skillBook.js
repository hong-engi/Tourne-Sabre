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
//   decoy ms r   wall len ms
//   record ms (heal back a share of damage taken)
// Client-only parts: `move` (dash|blink|nearest|turret|anchor|rewind|gate),
// `speed` [mult,ms], `phase` ms, `spin` [mult,ms], `blades` (orbiting swords),
// `recast` window ms. Numbers follow AUGMENT.md section 5-9, with the red-team
// fixes from section 2.3 (E10 retreats along the move direction, W02/W07
// guard all around, Q07/Q12/D05 hit boxes are wider).
const R=Math.PI/180;
function hit(o){o.t='hit';return o;}
const CROSS_SCAR_SWING={windupMs:65,strokeMs:90,strokes:2};
function crossScarDuration(swing){return swing.windupMs*2+swing.strokeMs*swing.strokes;}

const NEW_SKILLS = [
  // Q: precise strikes
  {id:'crossScar',code:'Q05',line:'Q',name:'십자참',cooldown:4500,duration:0,stunMs:1000,bleedPower:.25,bleedMs:3000,scarSwing:CROSS_SCAR_SWING,scarJitter:{angleDeg:18,lenMin:.7,lenMax:1.35,wMin:.65,wMax:1.3,side:22},description:'X자로 검흔을 긋습니다. 각 줄은 {atk=90%} 피해와 3초간 매초 {atk=25%} 출혈을 주며(교차점 적중 시 2중첩), 교차점에 존재하는 적은 1초 기절합니다.',
    fx:[hit({look:'crossScar',shape:'line',at:'nearestPoint',range:460,off:160,centered:true,len:400,w:84,angle:-45*R,power:0.9}),hit({look:'crossScar',shape:'line',at:'nearestPoint',range:460,off:160,centered:true,len:400,w:84,angle:45*R,power:0.9})]},
  {id:'needleRain',code:'Q07',line:'Q',name:'바늘비',cooldown:3500,duration:500,description:'0.5초 동안 작은 검 5개를 연달아 쏩니다. 검은 처음 닿은 적 하나에게 {atk=75%} 피해를 주고 밀쳐냅니다.',
    fx:[-2,-1,0,1,2].map(function(k,i){return hit({look:'needleRain',shape:'line',at:'self',len:420,w:44,angle:k*6*R,delay:i*100,power:.75,push:420,tag:'needle'+i});})},
  {id:'iaido',code:'Q08',line:'Q',name:'발도',cooldown:8400,duration:600,description:'제자리에서 {text=0.6초 동안 준비}하며 {text=범위 내} {hp}{text=이 가장 높은 적}을 고정하고, 그 적 방향으로 크게 베어 {atk=500%} 피해와 {text=3초 기절}을 줍니다.\n준비하는 동안 피해를 {guard=50%} 방어합니다.',
    speed:[0,600],fx:[hit({look:'iaido',shape:'line',at:'self',len:320,w:110,delay:600,power:5,status:{stun:3000},warn:true})]},
  {id:'sawThrow',code:'Q10',line:'Q',name:'톱날 투척',cooldown:9000,duration:3000,description:'톱날을 던져 3초 동안 총 13번 {atk=70%} 피해를 줍니다. 맞은 적은 {slow=70%} 느려집니다.',
    fx:[hit({look:'sawThrow',shape:'circle',at:'self',r:70,flight:{range:300,speed:900,centerStop:true},ticks:13,power:.7,status:{slow:[.3,350]},tag:'saw'})]},
  // W: defence and blade buffs
  {id:'parryStance',code:'W02',line:'W',name:'받아치기',cooldown:7000,duration:700,description:'공격을 받으면 자동으로 발동해 0.7초 동안 피해를 {guard=90%} 방어합니다. 그동안 공격을 받을 때마다 반격해 {atk=120%} 피해를 줍니다.',
    fx:[{t:'guard',dr:.9,ms:700},{t:'parry',ms:700,power:1.2,r:150}]},
  {id:'swordWall',code:'W08',line:'W',name:'검벽',cooldown:8000,duration:5000,description:'앞쪽에 검의 장벽을 5초 동안 세웁니다. 적 투사체를 막을 수 있으며, 벽에 닿은 적은 {atk=120%} 피해를 받고 밀려납니다. 보스는 지나오지만 3초에 한 번만 피해를 받고, 1.5초 동안 {slow=30%} 느려집니다.',
    fx:[{t:'wall',off:120,len:240,ms:5000,power:1.2,push:620}]},
];
const NEW_SPELLS = [
  {id:'bladeVeil',code:'W03',line:'D',name:'검막',cooldown:12000,duration:4000,description:'4초 동안 {shield=18%}를 얻고, 그동안 검이 {spin=15%} 빨리 돕니다.',
    spin:[1.15,4000],fx:[{t:'shield',pct:.18,ms:4000,src:'veil'}]},
  {id:'decoy',code:'D04',line:'D',name:'인형 소환',cooldown:20000,duration:0,description:'내 최대 체력의 {hp=3배}를 가진 인형을 세웁니다. 주변 적은 해당 인형을 대신 공격합니다.',fx:[{t:'decoy',r:300,hp:3}]},
  {id:'bloodFuel',code:'F07',line:'F',name:'피의 연료',cooldown:24000,duration:6000,description:'6초 동안 직접 주는 피해가 {damage=50%} 늘어나고, 주는 피해의 15%만큼 {hp}을 회복합니다.',fx:[{t:'buff',dmg:.5,ms:6000,steal:.15}]},
];
// Codes of the original 16 abilities, for exclusive augments.
const CODES={Q01:'reverse',Q02:'thrust',Q03:'boomerang',W01:'giant',E01:'accel',E02:'blink',R01:'twinBlade',R02:'turret',R03:'slam',
  D01:'blink',D02:'ghost',F01:'heal',F02:'barrier',F03:'exhaust',F04:'ignite',F08:'slam'};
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
  {id:'wallLaunch',tree:'titan',name:'날아가는 벽',tier:'gold',requires:'swordWall',exclusive:true,vals:{cooldownCut:.075,power:1.25,speed:650,durationMs:550,push:900},description:'\'검벽\'{text=이 끝나면 앞으로 날아가며} {text=닿은 적을 밀어내고} {atk=125%} 피해를 줍니다. 검벽 감옥은 제자리에서 터집니다.\n{cd=-7.5%}'},
  {id:'wallPassage',tree:'titan',name:'칼날 통로',tier:'gold',requires:'swordWall',exclusive:true,vals:{cooldownCut:.075,durationMs:2000,length:.15,damage:.15},description:'내 제자리에 세운 \'검벽\'을 {text=통과하면 2초 동안} {text=검이} {len=15%} 길어지고 검 피해가 {sword=15%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'wallNet',tree:'titan',name:'두 겹 검벽',tier:'prismatic',requires:'swordWall',exclusive:true,vals:{cooldownCut:.1,charges:1,power:.3,everyMs:300,slow:.5,width:55},description:'\'검벽\'의 최대 충전량이 1회 늘어납니다. 두 검벽의 중앙을 잇는 칼날 띠에 닿은 적은 0.3초마다 {atk=30%} 피해를 받고 {slow=50%} 느려집니다.\n{cd=-10%}'},
  {id:'wallIntercept',tree:'titan',name:'보스 저지',tier:'prismatic',requires:'swordWall',exclusive:true,vals:{cooldownCut:.1,stunMs:1500},description:'적이 \'검벽\'에 {text=처음 닿으면} {text=1.5초 동안 기절합니다}. 보스에게도 발동합니다.\n{cd=-10%}'},
  {id:'wallCitadel',tree:'titan',name:'성역의 요새',tier:'transcendent',requires:'swordWall',exclusive:true,vals:{durationMs:5000,damage:.5},description:'\'검벽\'이 사방을 감싸는 성채로 5초 동안 세워집니다. {text=성채 안에 있는 동안} {text=주는 피해가} {damage=50%} 늘어납니다.'},
  {id:'blinkCharge',tree:'lance',name:'돌격 2연속',tier:'gold',requires:'blink',exclusive:true,vals:{cooldownCut:-.2,charges:2},description:'\'돌격\'을 최대 2회까지 충전할 수 있지만 재사용 대기시간이 {cd=+20%} 늘어납니다.'},
  {id:'igniteSpread',tree:'storm',name:'점화 전염',tier:'gold',requires:'ignite',exclusive:true,vals:{intervalMs:2000,range:260,power:.3,durationMs:3000},description:'\'점화\'로 직접 불을 붙인 적은 2초마다 {text=주변 적 1명에게 화상을 옮깁니다}. {text=옮겨 붙은 적은 3초 동안} 매초 {atk=30%} 피해를 받습니다.'},
  {id:'smiteExecute',tree:'lance',name:'강타 처형',tier:'gold',needsAugment:'smite',vals:{range:320,power:1,refund:.5},description:'\'벼락\'이 노린 적을 처치하면 {text=가장 가까운 다른 적에게 벼락이 한 번 더 떨어지고} 벼락의 남은 재사용 대기시간이 {cd=50%} 감소합니다.'},
  {id:'decoyMagnet',tree:'resolve',name:'인형 자석',tier:'silver',requires:'decoy',exclusive:true,vals:{pull:3,speed:520},description:'인형이 서 있는 동안 {text=기본 경험치 결정 획득 거리의 3배 이내에 있는 경험치 결정을} {text=인형 주변으로 모읍니다}.'},
  {id:'endlessTurret',tree:'titan',name:'무한 포탑',tier:'prismatic',requires:'turret',exclusive:true,vals:{max:2,damage:.6},description:'\'검 포탑\'이 {text=사라지지 않고 남으며} {text=최대 포탑 수가 1개} 늘어납니다. 대신 포탑 피해가 {damage_minus=40%} 줄어듭니다.'},
  X('Q01','역회전 잔상','gold','\'역회전 베기\'가 {text=두 바퀴를 휘두르고 마지막 바퀴에 적을 밀칩니다}. 역회전 베기의 재사용 대기시간이 {cd=7.5%} 감소합니다.',{vals:{cooldownCut:.075,turns:2}}),
  X('Q02','꿰맨 상처','gold','\'찌르기\'에 맞은 적은 {text=3초 동안 매초} {atk=23%}에 해당하는 {text=출혈 피해를 받습니다}. 찌르기의 재사용 대기시간이 {cd=10%} 감소합니다.',{vals:{cooldownCut:.1,power:.23,durationMs:3000}}),
  X('Q03','손끝 조종','gold','\'부메랑\'이 {text=적을 맞힐 때마다} 부메랑의 재사용 대기시간이 {cd=0.13초} 줄어듭니다.',{vals:{refundMs:130}}),
  {id:'splitSword',code:'X-Q03-S',tree:'storm',name:'분리되는 검',tier:'silver',requires:'boomerang',exclusive:true,vals:{power:.35,cooldownCut:.05},preview:{blades:{count:1,r:100,ms:2600,speed:2.4},fx:[]},description:'\'부메랑\'을 던져도 몸 주위에 {text=예비 검 1자루가 남아 계속 돌며} {atk=35%} {text=피해를 줍니다}.\n{cd=-5%}'},
  X('Q05','정확한 교점','gold','\'십자참\'의 한 줄에만 맞아도 0.6초 기절하고, {text=교차점에 맞은 적은 1.6초 기절합니다}.\n{cd=-10%}',{vals:{stunMs:600,fullStunMs:1600},patch:{cooldownCut:.1}}),
  X('Q07','마지막 바늘','gold','\'바늘비\'의 검에 맞을 때마다 {text=일반 적의 기절이 0.5초 늘어납니다}. 보스는 0.5초간 {slow=30%} 느려집니다. {text=마지막 검은} {atk=150%} 피해를 줍니다.\n{cd=-10%}',{vals:{stunMs:500,bossSlow:.7,bossSlowMs:500},patch:{cooldownCut:.1}}),
  {id:'horizon',code:'X-Q08-H',tree:'skill',name:'지평선 절단',tier:'prismatic',requires:'iaido',exclusive:true,description:'\'발도\'의 {range}가 {text=2배 넓어집니다}. 발도의 재사용 대기시간이 {cd=10%} 감소합니다.',patch:{cooldownCut:.1}},
  X('Q08','납도','gold','\'발도\'로 적을 맞히면 0.35초 뒤 {text=같은 범위를 다시 베어} {atk=75%} 피해를 줍니다.\n{cd=-10%}',{vals:{delayMs:350,power:.75},patch:{cooldownCut:.1}}),
  X('Q10','이빨의 왕','prismatic','톱날이 머무는 동안 주변 적을 끌어당기고, {text=사라질 때 폭발해} {text=주변에} {atk=90%} 피해를 줍니다.\n{cd=-10%}',{vals:{radius:160,power:.9},patch:{setTag:{saw:{pull:90}},cooldownCut:.1}}),
  X('W01','거인의 뒷날','gold','\'거대 검\'을 장착하면 {text=항상 본체 검 반대편에 본체 길이의 70%인 검이 생겨} {atk=150%} 피해를 줍니다.\n{cd=-5%}',{vals:{cooldownCut:.05,length:.7,offset:.35,power:1.5}}),
  X('W02','완벽한 박자','gold','\'받아치기\'의 반격이 주변에 {atk=150%} 피해를 줍니다. {text=맞은 적은 1초 동안} {slow=40%} {text=느려집니다}.\n{cd=-10%}',{patch:{setT:{parry:{power:1.5,r:230,slow:[.6,1000]}},cooldownCut:.1}}),
  X('W03','깨지는 칼집','silver','\'검막\' {shield}이 {text=깨지거나 사라지면 파편 3개가 날아가} 닿은 적에게 {atk=50%} 피해를 주고 {text=크게 밀쳐냅니다}.\n{cd=-5%}',{vals:{targets:3,length:200,width:60,speed:850,power:.5,push:1100},patch:{cooldownCut:.05}}),
  X('W08','불타는 검벽','gold','\'검벽\'에 닿은 적은 {text=3초 동안 매초} {atk=30%}에 해당하는 {text=화상 피해를 받습니다}. 검벽의 재사용 대기시간이 {cd=10%} 감소합니다.',{vals:{burn:.3,burnMs:3000},patch:{cooldownCut:.1}}),
  X('E02','급정거','gold','\'돌진 베기\' 동안 검이 {len=1.2배} {text=길어집니다}. {text=넓어진 베기} {range}에 {atk=50%} 피해를 주고, 맞은 적은 1초 동안 {slow=40%} 느려집니다.\n{cd=-5%}',{vals:{cooldownCut:.05,length:240,spread:160,delayMs:120,power:.5,slow:.6,slowMs:1000,lengthScale:1.2}}),
  X('R01','엇박 쌍검','gold','\'쌍검\' 중 {text=검의 절반이 반대로 돕니다}. {text=적마다 반대로 도는 검에 처음 맞을 때} {sword=1.5배} 피해를 받습니다.\n{cd=-5%}',{vals:{cooldownCut:.05,firstHit:1.5},conflicts:['shadowTwinBlade']}),
  X('R02','회수 명령','gold','검 포탑 스킬을 다시 누르면 포탑이 내 자리로 돌아와 경로상의 적에게 {atk=70%} 피해를 줍니다. 포탑은 남은 지속시간 동안 계속 싸웁니다.\n{cd=-5%}',{vals:{cooldownCut:.05,width:70,power:.7,maxDistance:1500,windowMs:9000}}),
  X('R03','중심 타격','gold','\'내려찍기\'의 {text=중심에 맞은 적에게는} {damage=1.3배} 피해를 줍니다. 내려찍기의 재사용 대기시간이 {cd=5%} 감소합니다.',{vals:{cooldownCut:.05,centerRadius:70,centerPower:1.3}}),
  X('D01','접힌 출발점','gold','돌격으로 {text=떠난 자리에 1초 동안 검 흔적이 남아} {text=닿은 적에게} {atk=50%} 피해를 줍니다.\n{cd=-15%}',{vals:{cooldownCut:.15,radius:110,ticks:5,intervalMs:200,power:.5,durationMs:1000}}),
  X('D02','긴 보폭','silver','{text=\'유체화\'하는 동안} {speed=1.4배} 빨라집니다. 유체화의 재사용 대기시간이 {cd=5%} 감소합니다.',{vals:{cooldownCut:.05,speed:.4}}),
  {id:'xD03',code:'X-D03',tree:'storm',name:'정밀 벼락',tier:'gold',needsAugment:'smite',vals:{damage:2,refund:.2},description:'\'벼락\'이 {text=범위 안의 정예·보스를 먼저 노리고} 정예·보스에게 {damage=2배} 피해를 줍니다. {text=벼락으로 적을 처치하면} 남은 재사용 대기시간이 {cd=20%} 줄어듭니다.'},
  X('D04','가짜의 최후','gold','{text=인형이 부서질 때 폭발해} {text=주변 적에게} {atk=90%} 피해를 주고 1초 동안 {slow=30%} 느리게 합니다.',{vals:{radius:180,power:.9,slow:.7,slowMs:1000}}),
  X('D05','눈길 개척','gold','{text=표식으로 돌진한 길에 2초 동안 냉기가 남습니다}. 그 위에 있는 적은 {slow=40%} 느려집니다.',{vals:{width:60,ticks:4,intervalMs:500,slow:.6,slowMs:600,durationMs:2000}}),
  X('F02','방벽 파편','gold','방벽 {shield}이 {text=깨지거나 사라지면 가까운 적 4명에게} {atk=40%} {text=피해를 줍니다}.',{vals:{targets:4,power:.4,radius:400}}),
  X('F03','탈진 고리','gold','{text=\'탈진\'을 쓰면 가장 가까이 맞은 적의 자리에 2초 동안 장판이 생깁니다}. {text=장판 안의 다른 적은} {slow=35%} 느려집니다.',{vals:{radius:180,ticks:4,intervalMs:500,slow:.65,slowMs:600,durationMs:2000}}),
  X('F04','재점화','gold','{text=내 \'점화\'로 불타는 적을 검으로 2번 맞히면 그 적에게 불꽃이 터져} {atk=50%} 추가 피해를 줍니다.',{vals:{hits:2,power:.5}}),
  X('F07','불완전 연소','gold','\'피의 연료\'가 {text=9초 동안} 직접 주는 피해가 {damage=65%} 늘어나고, {text=준 피해의 20%만큼} {hp}을 회복합니다. 피의 연료의 재사용 대기시간이 {cd=12.5%} 감소합니다.',{patch:{description:'9초 동안 직접 주는 피해가 {damage=65%} 늘어나고, 준 피해의 20%만큼 {hp}을 회복합니다.',duration:9000,cooldownCut:.125,setT:{buff:{ms:9000,dmg:.65,steal:.2}}}}),
  {id:'slamFreeze',tree:'storm',name:'동결 파동',tier:'silver',requires:'slam',exclusive:true,vals:{cooldownCut:.05,rootMs:2000,slow:.5,slowMs:6000,clearRadius:700},description:'\'내려찍기\'가 주변 적을 2초 동안 얼려 움직이지 못하게 하고, 주변 넓은 범위의 적 투사체를 없앱니다.\n{cd=-5%}'},
  X('F08','빙판 깨기','gold','\'동결 파동\'에 얼어붙은 적에게 {text=얼어 있는 동안 내 검이 처음 적중하면} {atk=60%} 피해를 더 줍니다.',{needsAugment:'slamFreeze',vals:{power:.6}}),
  {id:'needleFocus',tree:'lance',name:'바늘비 집중',tier:'silver',requires:'needleRain',exclusive:true,vals:{cooldownCut:.05,spreadScale:.5,damagePerHit:.15},description:'\'바늘비\'가 절반만 퍼지며 {text=사거리 안 가장 강한 적을 노립니다}. {text=같은 적을 다시 맞힐 때마다} 바늘 피해가 {damage=15%} 늘어납니다.\n{cd=-5%}'},
  {id:'wallImpact',tree:'titan',name:'검벽 충격',tier:'gold',requires:'swordWall',exclusive:true,vals:{cooldownCut:.075,power:.5,windowMs:700},description:'\'검벽\'에 밀려난 적이 {text=다른 적과 부딪히면 두 적 모두} {atk=50%} 피해를 받습니다. {text=밀린 뒤 0.7초 안의 첫 충돌에만 발동합니다}.\n{cd=-7.5%}'},
  {id:'ghostSlam',tree:'storm',name:'유체화 강타',tier:'gold',requires:'ghost',exclusive:true,vals:{power:1.6,radius:240,fullDistance:2350},description:'\'유체화\'가 끝나면 {text=이동 거리에 따라} 주변에 최대 {atk=160%} 피해를 줍니다. 기본 최고 속도로 3초간 이동한 거리에서 최대 피해를 줍니다.'},
  {id:'igniteBurst',tree:'storm',name:'점화 폭발',tier:'silver',requires:'ignite',exclusive:true,vals:{intervalMs:3000},description:'\'점화\'로 내가 태우던 적에게 다시 점화나 화상을 걸면 {text=이전 화상의 남은 피해를 즉시 한꺼번에 줍니다}. 같은 적에게는 3초에 한 번 발동합니다.'},
  {id:'snowRaid',tree:'lance',name:'표식 급습',tier:'silver',requires:'markShot',exclusive:true,vals:{damage:.4},description:'\'표식\'으로 돌진하면 {text=대상의 체력이 낮을수록 피해가 늘어납니다}({text=최대 +40%}).'},
  {id:'wallShotBoost',tree:'lance',name:'검벽 투사체 강화',tier:'silver',requires:'swordWall',exclusive:true,vals:{cooldownCut:.05,boost:.3},description:'\'검벽\'을 통과한 내 투사체는 속도와 피해가 {damage=+30%} 늘어납니다. 투사체 하나당 한 번만 적용됩니다.\n{cd=-5%}'},
  {id:'wallChill',tree:'lance',name:'서리 검벽',tier:'silver',requires:'swordWall',exclusive:true,vals:{slow:.7,slowMs:2500,cooldownCut:.05},description:'\'검벽\'에 {text=닿은 적은 2.5초 동안} {slow=30%} 느려집니다. 검벽의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'airFlip',tree:'storm',name:'공중 제비',tier:'silver',requires:'blink',exclusive:true,vals:{width:1.5},description:'\'돌격\'하면 평소 돌격 경로의 1.5배 폭 안에 있는 적 {text=투사체도 지웁니다}.'},
  {id:'reverseGale',tree:'storm',name:'역회전 광풍',tier:'silver',requires:'reverse',exclusive:true,vals:{cooldownCut:.05,ticks:3,tickMs:150,power:.2,radiusScale:2.2},description:'\'역회전 베기\'가 끝나면 {text=주변 적에게} {atk=20%} {text=피해를 세 번 줍니다}. 역회전 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'reverseKnockStun',tree:'titan',name:'충돌 베기',tier:'gold',requires:'reverse',exclusive:true,vals:{cooldownCut:.075,knockback:2,stunMs:1000,windowMs:1500,minSpeed:60},description:'\'역회전 베기\'가 적을 2배 멀리 밀칩니다. 밀려난 일반·정예 적이 {text=벽이나 다른 적과 부딪히면} {text=1초간 기절합니다}.\n{cd=-7.5%}'},
  {id:'giantPulse',tree:'titan',name:'거대 검 파동',tier:'gold',requires:'giant',exclusive:true,vals:{cooldownCut:.075,power:.75,width:90,speed:1500},description:'\'거대 검\'을 {text=켤 때와 끝날 때} {text=앞쪽으로} {len}만큼 충격파를 쏴 {atk=75%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'accelBurst',tree:'storm',name:'회전 가속 폭발',tier:'gold',requires:'accel',exclusive:true,vals:{cooldownCut:.075,power:.5,cap:3,radius:260},description:'\'회전 가속\'{text=이 끝나면 주변 적에게} 회전 가속 중 돈 {text=바퀴당} {atk=50%} 피해를 줍니다(최대 {atk=300%}).\n{cd=-7.5%}'},
  {id:'thrustPierce',tree:'lance',name:'찌르기 관통',tier:'silver',requires:'thrust',exclusive:true,vals:{cooldownCut:.05,range:.3},description:'\'찌르기\'의 사거리가 +30% 늘어나고, 맞은 적을 {text=밀쳐내지 않고 뚫고 지나갑니다}.\n{cd=-5%}'},
  {id:'dashFlame',tree:'storm',name:'돌진 베기 잔광',tier:'silver',requires:'blink',exclusive:true,vals:{cooldownCut:.05,durationMs:1500,intervalMs:500,power:.15,width:70},description:'\'돌진 베기\'의 {text=경로에 불꽃이 1.5초 동안 남아} {text=0.5초마다} {atk=15%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'dashCharge',tree:'lance',name:'돌진 베기 충전',tier:'gold',requires:'dash',exclusive:true,vals:{cooldownCut:-.1,charges:2},description:'\'돌진 베기\'를 2회까지 충전할 수 있습니다. 돌진 베기의 재사용 대기시간이 {cd=+10%} 늘어납니다.'},
  {id:'twinCross',tree:'storm',name:'쌍검 교차',tier:'silver',requires:'twinBlade',exclusive:true,vals:{cooldownCut:.05,power:1,radius:240,width:100},description:'\'쌍검\'이 {text=끝날 때 두 검이 합쳐지며} {text=주변을 X자로 크게 베어} {atk=100%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'twinCrossBlast',tree:'storm',name:'쌍검 교차 폭발',tier:'gold',requires:'twinBlade',exclusive:true,vals:{cooldownCut:.075,windowMs:1500,intervalMs:2000,power:.25,radius:130},description:'\'쌍검\'의 두 검으로 {text=1.5초 안에 같은 적을 맞히면} {text=주변에} {atk=25%} 피해를 주는 충격파가 터집니다(적마다 2초).\n{cd=-7.5%}'},
  {id:'turretBlast',tree:'titan',name:'검 포탑 자폭',tier:'gold',requires:'turret',exclusive:true,vals:{cooldownCut:.075,power:1.25,radius:240},description:'\'검 포탑\'이 서 있을 때 스킬을 다시 누르면 {text=포탑을 거두며 그 자리에서 폭발해} {text=주변에} {atk=125%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'turretSlam',tree:'titan',name:'포탑 강화',tier:'silver',requires:'turret',exclusive:true,vals:{cooldownCut:.05,intervalMs:4000,power:.6,radius:200},description:'\'검 포탑\'이 {text=4초마다 주변을 내려찍어} {atk=60%} 피해를 줍니다. 검 포탑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'turretLink',tree:'titan',name:'포탑 연계',tier:'gold',requires:'turret',exclusive:true,needsAugment:'turretTwin',vals:{cooldownCut:.075,intervalMs:500,power:.2,width:50},description:'\'검 포탑\'이 {text=2개 이상 있으면 포탑 사이에 전기가 흘러} {text=닿은 적에게} 0.5초마다 {atk=20%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'turretBond',tree:'titan',name:'기사와 포탑',tier:'gold',requires:'turret',exclusive:true,vals:{radius:200,knightDamage:.25,turretDamage:.4},description:'가까이에 내 \'검 포탑\'이 있으면 {text=내 검의 피해가} {sword=25%} 늘어납니다. 범위 안의 포탑은 {text=자기 검의 피해가} {sword=40%} 늘어납니다. 포탑이 여러 개 있어도 내 효과는 한 번만 적용됩니다.'},
  {id:'turretMarch',tree:'titan',name:'행군 포탑',tier:'gold',requires:'turret',exclusive:true,vals:{stopRadius:110,moveSpeed:260},description:'\'검 포탑\'이 {text=나와 일정 거리 이상 멀어지면 내 쪽으로 이동하며 싸웁니다}. 가까이 오면 멈춥니다.'},
  {id:'boomerangOrbit',tree:'storm',name:'부메랑 궤도',tier:'gold',requires:'boomerang',exclusive:true,vals:{cooldownCut:.075,range:.2,turns:1},description:'\'부메랑\'이 던진 자리에서 원을 {text=한 바퀴 넓혀 나갔다가 한 바퀴 좁히며 돌아옵니다}. 사거리가 20% 늘어납니다.\n{cd=-7.5%}'},
  {id:'boomerangMagnet',tree:'lance',name:'부메랑 자석',tier:'silver',requires:'boomerang',exclusive:true,vals:{cooldownCut:.05,radius:90},description:'\'부메랑\'이 {text=돌아오며 주변의 경험치 결정과 아이템을 회수합니다}. 부메랑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'boomerangCatch',tree:'lance',name:'부메랑 회수 가속',tier:'silver',requires:'boomerang',exclusive:true,vals:{catchCut:.3,awayDistance:140,catchRadius:60},description:'돌아오는 \'부메랑\'을 던진 자리에서 벗어나 {text=직접 마중 나가 받으면} 부메랑의 남은 재사용 대기시간이 {cd=30%} 감소합니다.'},
  {id:'boomerangSplit',tree:'storm',name:'부메랑 분열',tier:'silver',requires:'boomerang',exclusive:true,vals:{cooldownCut:.05,power:.55,range:340,speed:980,radius:26},description:'\'부메랑\'이 {text=한 번 던진 검이 각 적에게 처음 닿을 때 파편 2개가} {text=양옆으로 튕겨 나가} 각각 {atk=55%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'crossStar',tree:'lance',name:'십자 검흔 확장',tier:'silver',requires:'crossScar',exclusive:true,vals:{cooldownCut:.05,power:.5},description:'\'십자참\'에 {text=선이 2줄 더 추가되어 별 모양으로 벱니다}. 추가된 선은 각각 {atk=50%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'needleScatter',tree:'lance',name:'바늘비 산탄',tier:'silver',requires:'needleRain',exclusive:true,vals:{cooldownCut:.05,extraNeedles:2,spread:8},description:'\'바늘비\'의 {text=바늘이 2개 늘어나고 더 넓은 부채꼴}로 쏩니다. 바늘비의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'needleReload',tree:'lance',name:'바늘비 재장전',tier:'silver',requires:'needleRain',exclusive:true,vals:{intervalMs:3000},description:'\'바늘비\'로 적을 처치하면 바늘비 충전이 1회 회복됩니다. 3초에 한 번 발동합니다.'},
  {id:'iaidoBlink',tree:'lance',name:'발도 순간이동',tier:'gold',requires:'iaido',exclusive:true,offerConflicts:['iaidoCircle'],vals:{cooldownCut:.075,radius:200,power:1.5,push:1200,invulnerableMs:400},description:'\'발도\'로 {text=베기의 끝에 순간이동해} 주변 적에게 {atk=150%} 피해를 주고 밀쳐냅니다. {text=도착 후 0.4초간 무적입니다}.\n{cd=-7.5%}'},
  {id:'sawTwin',tree:'storm',name:'톱날 다중 투척',tier:'gold',requires:'sawThrow',exclusive:true,vals:{cooldownCut:.075,angle:15,damageCut:.35},description:'톱날을 정면에서 좌우로 15도씩 벌려 {text=하나씩, 총 2개 던집니다}. 톱날마다 피해가 {damage_minus=35%} 줄어듭니다.\n{cd=-7.5%}'},
  {id:'wallBank',tree:'titan',name:'검벽 반사 강화',tier:'gold',requires:'swordWall',exclusive:true,vals:{cooldownCut:.075,max:5,power:.3,speed:700,flightMs:900,radius:10},description:'\'검벽\'이 {text=막은 투사체를 최대 5발 모읍니다}. {text=벽이 사라지면 전방으로 발사해} 한 발당 {atk=30%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'wallChase',tree:'titan',name:'검벽 추격',tier:'silver',requires:'swordWall',exclusive:true,vals:{cooldownCut:.05,speed:.35,baseSpeed:432},description:'\'검벽\'이 {text=세워진 방향으로} 기본 속도의 {speed=0.35배}로 {text=전진합니다}. 검벽의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'parryDash',tree:'resolve',name:'받아치기 이동',tier:'gold',requires:'parryStance',exclusive:true,vals:{cooldownCut:.075,power:.9,range:400,stopGap:30},description:'\'받아치기\'의 {text=첫 반격을 일으킨 적이 가까우면 그 적에게 짧게 돌진하며} {atk=90%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'turretLegion',tree:'titan',name:'무한 포탑 군단',tier:'transcendent',requires:'turret',exclusive:true,vals:{max:3,damage:.7,orbitRadius:260,followSpeed:340},description:'\'검 포탑\'이 {text=사라지지 않고 최대 포탑 수가 2개 늘어나} {text=나를 따라다니며 싸웁니다}. 포탑 피해가 {damage_minus=30%} 줄어듭니다.'},
  {id:'boomerangSwarm',tree:'storm',name:'부메랑 떼',tier:'prismatic',requires:'boomerang',exclusive:true,vals:{count:3,spreadDeg:60,damageCut:.3,cooldownCut:.1},description:'\'부메랑\'을 던질 때 {text=3개가 넓은 부채꼴로 날아갑니다}. 부메랑마다 피해가 {damage_minus=30%} 줄어듭니다. 부메랑의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'meteorSlam',tree:'titan',name:'낙우검술',tier:'transcendent',requires:'slam',exclusive:true,vals:{count:10,power:1,radius:119,areaRadiusScale:3,staggerMs:80},description:'{text=\'내려찍기\'가 시전되면 거대한 검 10자루가 차례로 떨어져} {text=각각} 피해를 줍니다.'},
  {id:'earthSplitIaido',tree:'lance',name:'대지 가르기 발도',tier:'transcendent',requires:'iaido',exclusive:true,vals:{len:1400,durationMs:3000,intervalMs:500,power:.25,cooldownCut:.1},description:'\'발도\'가 {text=화면 끝까지 뻗고 3초간 불길을 남겨} 매초 {atk=50%} 피해를 줍니다. {text=다른 증강의 길이 증가량은 발도 피해로 바뀝니다}.\n{cd=-10%}'},
  {id:'merryGoRound',tree:'storm',name:'회전목마',tier:'transcendent',requires:'reverse',exclusive:true,vals:{durationMs:3000,turns:10,cooldownCut:-.5,damageScale:.75},description:'\'역회전 베기\'가 {text=3초 동안 기본 10바퀴}를 돌며 {damage=0.75배} 피해를 줍니다. {text=검 회전이 빠를수록 더 많이} 돌고 대기시간이 {cd=1.5배}로 늘어납니다.'},
  {id:'highwayDash',tree:'lance',name:'고속도로 돌진',tier:'transcendent',requires:'blink',exclusive:true,offerConflicts:['blinkPinball','dashSquad'],vals:{maxDistance:1400,speed:1400,power:1.5,radius:180,maxCarry:12,invulnerableMs:660,corridor:90,turnRate:.9},description:'\'돌진 베기\'로 길게 돌진해 {text=일반 적을 최대 12명까지} 밀고 가며, 끝에서 {atk=150%} 피해를 줍니다. 조금씩 방향을 틀 수 있고, {text=처음 0.66초간 무적}입니다.'},
  {id:'sawMayhem',tree:'storm',name:'톱날 대소동',tier:'prismatic',requires:'sawThrow',exclusive:true,vals:{durationMs:6000,rehitMs:500,power:.45,speed:720,maxBounces:12,cooldownCut:-.5},description:'톱날이 6초간 {text=벽과 적에 튕기며} {atk=45%} 피해를 줍니다({text=적마다 0.5초}). \'톱날 투척\'의 재사용 대기시간이 {cd=1.5배}로 늘어납니다.'},
  {id:'blinkPinball',tree:'lance',name:'돌격 핀볼',tier:'transcendent',requires:'blink',exclusive:true,offerConflicts:['highwayDash','dashSquad'],vals:{bounces:5,power:1,range:420,stepMs:80,radius:110},description:'\'돌진 베기\'를 쓰면 {text=적에서 적으로 최대 5번 순간이동하며} 각각 {atk=100%} 피해를 주고 {text=마지막 적 옆에 멈춥니다}.'},
  {id:'ghostRampage',tree:'storm',name:'유체화 영혼폭주',tier:'transcendent',requires:'ghost',exclusive:true,vals:{movement:1.75,power:1,rehitMs:500,radius:50},description:'\'유체화\' 동안 {speed=1.75배} 빨라지고, {text=통과한 적에게} {atk=100%} {text=피해를 줍니다}(같은 적은 0.5초에 한 번).'},
  {id:'judgmentSmite',tree:'storm',name:'심판의 벼락',tier:'transcendent',needsAugment:'smite',vals:{count:6,staggerMs:220,radius:180,power:1,range:900},description:'\'벼락\'이 {text=주변 적에게 6번 차례로 떨어지며,광역 피해}를 줍니다.'},
  {id:'endlessFreeze',tree:'storm',name:'무한 동결',tier:'transcendent',requires:'slam',needsAugment:'slamFreeze',exclusive:true,vals:{intervalMs:8000,power:.75,radius:170},description:'8초마다 \'내려찍기\'가 저절로 발동합니다. {text=얼어붙은 적을 때리면 얼음이 부서지며} 주변에 {atk=75%} 피해를 줍니다({text=빙결마다 1회}).'},
  {id:'bloodFuelOverdrive',tree:'resolve',name:'피의 연료 폭주',tier:'prismatic',requires:'bloodFuel',exclusive:true,vals:{hpBurn:.06,damage:.1,maxStacks:5,intervalMs:1000},description:'\'피의 연료\' 중 매초 최대 체력의 6%를 소모해 주는 피해가 {damage=10%} 늘어납니다(최대 5회). 체력을 소모할 수 없으면 피해가 더 늘어나지 않습니다. {text=체력은 1 아래로 줄지 않으며}, {text=끝나면 소모한 만큼 회복합니다}.'},
  {id:'turretRebellion',tree:'titan',name:'포탑의 반란',tier:'prismatic',requires:'turret',exclusive:true,vals:{wakeMs:3000,durationScale:2,moveSpeed:180,cooldownCut:.1},description:'\'검 포탑\'이 세워진 뒤 {text=3초가 지나면 가장 가까운 적을 쫓아다니며 싸웁니다}. 검 포탑의 {text=지속시간이 2배}가 됩니다.\n{cd=-10%}'},
  {id:'decoyLegion',tree:'resolve',name:'인형 군단',tier:'prismatic',requires:'decoy',exclusive:true,vals:{count:5,durationMs:8000,hpScale:.5,spreadRadius:220},description:'\'인형 소환\'을 쓰면 {text=주변에 인형 5개가 8초 동안 나타납니다}. {text=각 인형의 체력은} 기본 인형의 {hp=0.5배}입니다.'},
  {id:'boomerangPingPong',tree:'storm',name:'부메랑 핑퐁',tier:'transcendent',requires:'boomerang',exclusive:true,vals:{bounces:12,power:1.1,range:560,speed:900,radius:42},description:'\'부메랑\'이 {text=최대 거리에서 바로 돌아오지 않고 적과 적 사이를 최대 12번 튕기며} {atk=110%} {text=피해를 줍니다}.'},
  {id:'giantShatter',tree:'titan',name:'거대 검 해방',tier:'prismatic',requires:'giant',exclusive:true,vals:{count:16,power:.4,maxHitsPerEnemy:3,range:420,speed:780,radius:24,cooldownCut:.1},description:'\'거대 검\'이 끝나면 검이 부서져 파편 16개가 사방으로 날아가 각각 {atk=40%} 피해를 줍니다. {text=같은 적은 최대 3개에 맞습니다}.\n{cd=-10%}'},
  {id:'iaidoSpiritBomb',tree:'lance',name:'발도 원기옥',tier:'transcendent',requires:'iaido',exclusive:true,vals:{chargeMs:1800,len:1400,widthScale:3,powerScale:6,stunMs:3000,cooldownScale:3.5},description:'\'발도\'가 {text=주변 적을 붙잡고 1.8초간 무적이 된 뒤}, 화면 끝까지 너비 3배의 검기로 {damage=6배} 피해를 줍니다. 발동 시 {text=모든 적을 3초간 기절시킵니다}.\n{cd=3.5배}'},
  {id:'swordWallPrison',tree:'titan',name:'검벽 감옥',tier:'transcendent',requires:'swordWall',exclusive:true,vals:{everyMs:250,power:.4,radius:140,ringWidth:45},description:'\'검벽\'이 {text=나를 감싸고 따라다닙니다}. {text=적 투사체를 막고}, 닿은 적에게 0.25초마다 {atk=40%} 피해를 줍니다.'},
  {id:'sawSkate',tree:'storm',name:'톱날 스케이트',tier:'gold',requires:'sawThrow',exclusive:true,vals:{durationMs:1200,dist:520,everyMs:150,power:.3,radius:75},description:'\'톱날 투척\'을 쓰면 바라보는 방향으로 {text=1.2초간 무적 상태로 미끄러집니다}. {text=닿은 적에게} 0.15초마다 {atk=30%} 피해를 줍니다.'},
  {id:'parryPro',tree:'resolve',name:'받아치기 프로',tier:'prismatic',requires:'parryStance',exclusive:true,vals:{extendMs:500,maxExtendMs:3000,damage:.25,cooldownCut:.1},description:'\'받아치기\' 동안 {text=공격을 막을 때마다 지속시간이 0.5초 늘어납니다}({text=최대 +3초}). 반격 피해가 {damage=25%} 늘어납니다.\n{cd=-10%}'},
  {id:'igniteFusion',tree:'storm',name:'점화 핵융합',tier:'prismatic',requires:'ignite',exclusive:true,vals:{power:2,radius:170,intervalMs:3000},description:'불타는 두 적이 서로 부딪히면 폭발해 주변 적에게 {atk=200%} 피해를 줍니다(적마다 3초에 한 번).'},
  {id:'burningWeakness',tree:'storm',name:'타오르는 약점',tier:'prismatic',requires:'ignite',exclusive:true,vals:{damage:.25,durationBonus:.5,cooldownCut:.1},description:'\'점화\' {text=지속시간이 50% 늘어납니다}. {text=불타고 있는 적은} 나에게 받는 모든 피해가 {def=25%} 늘어납니다.\n{cd=-10%}'},
  {id:'exhaustPandemic',tree:'resolve',name:'탈진 대유행',tier:'prismatic',requires:'exhaust',exclusive:true,vals:{durationScale:2},description:'\'탈진\'의 지속시간이 2배가 됩니다. 탈진에 걸린 적이 {text=다른 적과 닿으면 남은 지속시간만큼 탈진을 옮깁니다}(시전마다 적별 1회).'},
  {id:'barrierReflector',tree:'resolve',name:'검막 반사판',tier:'transcendent',requires:'bladeVeil',exclusive:true,vals:{share:1.5,cap:2.5,durationScale:.5},description:'\'검막\'이 절반만 지속되지만 {text=피해를 모두 막고}, 막은 피해의 150%를 {text=공격한 적에게 돌려줍니다}(공격당 최대 {atk=250%}).'},
  {id:'trojanHorse',tree:'titan',name:'트로이의 목마',tier:'prismatic',requires:'decoy',exclusive:true,vals:{durationMs:6000,power:.4,radius:150,everyMs:600},description:'{text=인형이 부서지면 그 자리에서 아군 전사들이 6초 동안 싸우며} 0.6초마다 {text=주변 적에게} {atk=40%} 피해를 줍니다.'},
  {id:'fixedGiantBlade',tree:'titan',name:'거대 검 고정',tier:'prismatic',requires:'giant',exclusive:true,vals:{rehitMs:250,power:.23,cooldownCut:.1},description:'\'거대 검\'을 켜면 검이 {text=이동 방향으로 고정되어 앞쪽 적 투사체를 막고}, {text=닿은 적에게} 0.25초마다 {atk=23%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'twinBladeMerge',tree:'titan',name:'쌍검 합체',tier:'prismatic',requires:'twinBlade',exclusive:true,vals:{lengthScale:1.7,damageScale:1.85,cooldownCut:.1},description:'\'쌍검\'을 켜면 추가 검이 생기지 않고 두 검이 합쳐져 길이 {len=1.7배}, 피해 {sword=1.85배}인 검 한 자루가 돕니다.\n{cd=-10%}'},
  {id:'turretSwordMerge',tree:'titan',name:'포탑 검 합체',tier:'gold',requires:'turret',exclusive:true,vals:{durationMs:5000,radius:65,power:1,cooldownCut:.075,graceMs:500},preview:{blades:{count:1,r:100,ms:2600,speed:2.4},fx:[]},description:'\'검 포탑\' 바로 {text=옆에 서면 포탑이 사라지고} {text=5초 동안 그 검이 내 추가 검으로 합류합니다}(포탑당 1회).\n{cd=-7.5%}'},
  {id:'boomerangDrag',tree:'storm',name:'부메랑 넉백',tier:'silver',requires:'boomerang',exclusive:true,vals:{cooldownCut:.05,push:520,durationMs:400},description:'\'부메랑\'에 맞은 일반 적이 0.4초 동안 {text=부메랑이 날아가는 방향으로 끌려갑니다}.\n{cd=-5%}'},
  {id:'reverseConfuse',tree:'storm',name:'역회전 혼란',tier:'prismatic',requires:'reverse',exclusive:true,vals:{cooldownCut:.1,durationMs:1500},description:'\'역회전 베기\'에 맞은 일반 적이 1.5초 동안 어지러워하며 무작위 방향으로 걸어갑니다.\n{cd=-10%}'},
  {id:'reverseRebound',tree:'storm',name:'역회전 반동',tier:'prismatic',requires:'reverse',exclusive:true,vals:{per:.1,durationMs:5000,cooldownCut:.1},description:'\'역회전 베기\'로 {text=맞힌 적 1명마다 5초 동안} 검이 {spin=10%} 빨리 돌고 주는 피해가 {damage=10%} 늘어납니다.\n{cd=-10%}'},
  {id:'reverseWindBlade',tree:'storm',name:'사방 검풍',tier:'gold',requires:'reverse',exclusive:true,vals:{power:.6,len:320,width:100,speed:1100,cooldownCut:.075},description:'\'역회전 베기\'가 {text=한 바퀴 돌 때마다 검이 향한 네 방향으로 차례로 검풍을 날려} 닿은 적에게 {atk=60%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'parryReach',tree:'resolve',name:'넓은 반격',tier:'silver',requires:'parryStance',exclusive:true,vals:{radius:.4,cooldownCut:.05},description:'\'받아치기\' 반격의 {range}가 {text=40% 넓어집니다}. 받아치기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'parryTaunt',tree:'resolve',name:'받아치기 도발',tier:'silver',requires:'parryStance',exclusive:true,vals:{cooldownCut:.05,durationMs:1000,radius:320,pull:140},description:'\'받아치기\'가 발동하면 1초 동안 주변 적을 내 쪽으로 끌어당깁니다. 받아치기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'blinkLightning',tree:'storm',name:'돌격 번개',tier:'silver',requires:'blink',exclusive:true,vals:{power:.6,width:80,cooldownCut:.05},preview:{fx:[{look:'lightningLink',t:'hit',shape:'line',at:'self',len:300,w:80,power:.6,tag:'blinkBolt'}]},description:'\'돌진 베기\' {text=경로를 따라 번개가 떨어져} 닿은 적에게 {atk=60%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'decoySwap',tree:'resolve',name:'인형 스왑',tier:'gold',requires:'decoy',exclusive:true,vals:{windowMs:10000},description:'인형이 서 있는 동안 \'인형 소환\'을 다시 누르면 인형과 위치를 맞바꿉니다(인형마다 1회).'},
  {id:'turretTeleport',tree:'titan',name:'포탑 텔포',tier:'gold',requires:'turret',exclusive:true,vals:{power:.5,intervalMs:4000,range:480,minDist:140,width:70,cooldownCut:.075},description:'멀리 있는 \'검 포탑\' 쪽으로 이동하면 포탑 위치로 빠르게 이동하며 경로의 적에게 {atk=50%} 피해를 줍니다(4초마다).\n{cd=-7.5%}'},
  {id:'turretGate',tree:'titan',name:'포탑 관문',tier:'transcendent',requires:'turret',exclusive:true,vals:{max:3,durationMs:6000,power:3,width:80,enterRadius:60,intervalMs:1500},description:'\'검 포탑\'을 {text=3개까지 세우고 6초 더 유지}합니다. 포탑에 들어가면 다음 포탑으로 순간이동하며, {text=사이의 적에게} {atk=300%} 피해를 줍니다(1.5초마다).'},
  {id:'lingeringTwin',tree:'storm',name:'남은 검',tier:'gold',requires:'twinBlade',exclusive:true,vals:{durationMs:3000,size:.6,power:.38,cooldownCut:.075},description:'\'쌍검\'이 끝나도 추가 검이 크기 0.6배로 {text=3초 동안 남아} {atk=38%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'twinOrbitDetour',tree:'storm',name:'궤도 이탈',tier:'gold',requires:'twinBlade',exclusive:true,vals:{durationMs:1500,dist:220,power:.38,everyMs:300,radius:95,cooldownCut:.075},description:'\'쌍검\'이 끝날 때 추가 검이 {text=이동 방향으로 날아가} 1.5초 동안 그 자리에서 돌며 0.3초마다 {atk=38%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'shadowTwinBlade',tree:'lance',name:'젓가락',tier:'gold',requires:'twinBlade',exclusive:true,conflicts:['xR01'],vals:{delayMs:300,windowMs:1000,damage:1,cooldownCut:.075},description:'\'쌍검\'의 추가 검이 다른 검을 0.3초 늦게 따라갑니다. 다른 검에 맞은 적을 {text=1초 안에 다시 맞히면 확정 치명타}가 됩니다.\n{cd=-7.5%}'},
  {id:'growingTwinBlades',tree:'storm',name:'불어나는 칼날',tier:'gold',requires:'twinBlade',exclusive:true,vals:{durationMs:2000,max:3,power:.38,cooldownCut:.075},description:'\'쌍검\' 동안 {text=적을 처치할 때마다} 2초 동안 {atk=38%} 피해를 주는 추가 검이 1자루 더 생깁니다({text=최대 3자루}).\n{cd=-7.5%}'},
  {id:'bladeDanceCycle',tree:'storm',name:'검무 순환',tier:'prismatic',requires:'twinBlade',exclusive:true,vals:{durationMs:6000,damageScale:.88},description:'\'쌍검\'이 {text=6초 동안 지속}되며 검마다 {sword=0.88배} 피해를 줍니다.'},
  {id:'houndTwinBlade',tree:'storm',name:'사냥개 검',tier:'prismatic',requires:'twinBlade',exclusive:true,vals:{damageScale:.88,range:480,moveSpeed:1050,moveAccel:6500,arrivalRadius:6,turnSpeed:20,standoff:38,halfArc:1.1,swingAdvance:32,swingSlide:94,windupMs:110,swingMs:220,recoveryMs:300,cooldownCut:.1},description:'\'쌍검\'의 추가 검이 {text=가까운 적에게 날아가} 직접 휘둘러 벱니다. 대상이 쓰러지면 다음 적을 찾아갑니다. 쌍검의 검이 {sword=0.88배} 피해를 줍니다.\n{cd=-10%}'},
  {id:'myriadBladeDance',tree:'storm',name:'만검 무도',tier:'transcendent',requires:'twinBlade',exclusive:true,vals:{durationAddMs:2000,mult:2,power:1},description:'\'쌍검\'의 지속시간이 {text=2초 늘어나고}, 쌍검을 켠 동안 {text=가진 모든 검이 2배로 늘어납니다}.'},
  {id:'decoyTurret',tree:'resolve',name:'미끼 포탑',tier:'silver',requires:'turret',exclusive:true,vals:{durationMs:2000,radius:280,cooldownCut:.05},description:'\'검 포탑\'을 세운 뒤 2초 동안 {text=주변 일반 적이 포탑 쪽으로 다가갑니다}. 검 포탑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'throwTurret',tree:'titan',name:'던져 세우기',tier:'silver',requires:'turret',exclusive:true,vals:{dist:240,power:.4,radius:110,cooldownCut:.05},description:'\'검 포탑\'을 발밑 대신 {text=이동 방향 앞쪽에 던져 세우고}, 떨어진 자리의 적에게 {atk=40%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'turretSupportFire',tree:'titan',name:'지원 사격',tier:'prismatic',requires:'turret',exclusive:true,vals:{power:.6,len:400,width:52,maxHitsPerEnemy:2,cooldownCut:.1},description:'\'검 포탑\'이 서 있는 동안 {text=다른 스킬을 쓰면 각 포탑이 같은 방향으로 검기를 날려} {atk=60%} 피해를 줍니다(적마다 최대 2회 적중).\n{cd=-10%}'},
  {id:'boomerangPull',tree:'storm',name:'끌고 오기',tier:'silver',requires:'boomerang',exclusive:true,vals:{pull:420,durationMs:300,cooldownCut:.05},description:'돌아오는 \'부메랑\'에 맞은 일반 적이 내 쪽으로 끌려옵니다. 부메랑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'ricochetBoomerang',tree:'storm',name:'튕기는 칼',tier:'gold',requires:'boomerang',exclusive:true,vals:{bounces:3,power:.53,range:450,speed:840,radius:42,cooldownCut:.075},description:'\'부메랑\'이 최대 거리에 이르면 {text=가까운 적 사이를 최대 3번 튕기며} {atk=53%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'emptyHandWeight',tree:'storm',name:'빈손의 무게',tier:'gold',requires:'boomerang',exclusive:true,vals:{spin:.5,damage:.15,cooldownCut:.075},description:'\'부메랑\'이 {text=날아가 있는 동안 몸 주위에 남은 검이} {spin=50%} 빨리 돌고 검 피해가 {sword=15%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'prismBoomerang',tree:'storm',name:'프리즘 부메랑',tier:'prismatic',requires:'boomerang',exclusive:true,vals:{burn:.7,bleed:.7,dotMs:3000,shock:.9,slow:.5,slowMs:1500,stunMs:600,pull:420,cooldownCut:.1},description:'\'부메랑\'은 던질 때마다 {text=여섯 빛깔 중 두 가지를 띱니다}. {text=돌아오는 부메랑에 맞은 적은} 그 두 빛깔의 효과를 받습니다.\n{detail=빛깔|빨강 화상·주황 출혈(3초간 매초 {atk=70%}), 노랑 감전({atk=90%}), 하늘 둔화({slow=50%} 1.5초), 파랑 기절(0.6초), 보라 끌어당김.}\n{cd=-10%}'},
  {id:'returnStrike',tree:'lance',name:'귀환 일격',tier:'prismatic',requires:'boomerang',exclusive:true,vals:{perHit:.5,charges:3,cooldownCut:.1},description:'\'부메랑\'이 돌아오면 이번 투척의 적중 횟수당 {text=다음 검 적중 3회의 피해가} {sword=50%} 늘어납니다.\n{cd=-10%}'},
  {id:'slamPullRim',tree:'titan',name:'끌어들이는 테두리',tier:'silver',requires:'slam',exclusive:true,vals:{outerRatio:.75,pull:900,cooldownCut:.05},description:'\'내려찍기\' 반경의 바깥쪽 25%에 맞은 일반 적은 밀려나는 대신 중심 쪽으로 끌려옵니다.\n{cd=-5%}'},
  {id:'crackedEarth',tree:'titan',name:'갈라진 땅',tier:'silver',requires:'slam',exclusive:true,vals:{durationMs:4000,damage:.15,cooldownCut:.05},description:'내려찍은 자리에 4초 동안 균열이 남아, {text=균열 위의 적이 받는 피해가} {def=15%} 늘어납니다.\n{cd=-5%}'},
  {id:'quakeLine',tree:'titan',name:'지진 줄기',tier:'gold',requires:'slam',exclusive:true,vals:{count:3,step:140,delayStepMs:150,power:.75,radius:120,cooldownCut:.075},description:'\'내려찍기\'의 충격이 {text=이동 방향으로 세 번 이어서 뻗어 나가} 각각 {atk=75%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'reboundSlam',tree:'titan',name:'반동 도약',tier:'gold',requires:'slam',exclusive:true,vals:{minTargets:3,delayMs:500,power:.75,cooldownCut:.075},description:'\'내려찍기\'로 {text=적을 3명 이상 맞히면} 0.5초 뒤 현재 자리에서 {text=한 번 더 내려찍어} {atk=75%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'slamInterrupt',tree:'titan',name:'돌진 끊기',tier:'gold',requires:'slam',exclusive:true,vals:{damage:1.5,stunMs:2000,cooldownCut:.075},description:'돌진 중인 적을 \'내려찍기\'로 맞히면 {damage=1.5배} 피해를 주고 2초 동안 기절시킵니다(보스는 기절하지 않습니다).\n{cd=-7.5%}'},
  {id:'fallingSlamBlades',tree:'titan',name:'쁘띠 운석',tier:'gold',requires:'slam',exclusive:true,vals:{count:3,delayMs:400,power:.9,radius:95,areaRadiusScale:1,cooldownCut:.075},description:'내려찍은 0.4초 뒤 {range} 안에 {text=작은 운석 3개가 떨어져} 각각 {atk=90%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'chargedSlam',tree:'titan',name:'모아 찍기',tier:'prismatic',requires:'slam',exclusive:true,vals:{chargeMs:800,radiusScale:1.5,damageScale:1.5,movement:.5,cooldownCut:.1},description:'\'내려찍기\'가 {text=0.8초 동안 힘을 모은 뒤} {range} 1.5배, {damage=1.5배}로 내려찍습니다. 힘을 모으는 동안 {speed=0.5배}로 줄어듭니다.\n{cd=-10%}'},
  {id:'wideSlam',tree:'titan',name:'넓은 진동',tier:'silver',requires:'slam',exclusive:true,vals:{radius:.2,cooldownCut:.05},description:'\'내려찍기\' {range}가 {text=20% 넓어집니다}. 내려찍기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'slamEcho',tree:'titan',name:'땅울림 회수',tier:'silver',requires:'slam',exclusive:true,vals:{perHit:.04,max:.4,cooldownCut:.05},description:'\'내려찍기\'에 맞은 {text=적 1명당 내려찍기의 남은 재사용 대기시간이 4% 감소합니다}(최대 40%).\n{cd=-5%}'},
  {id:'slamLaunch',tree:'titan',name:'띄워 올리기',tier:'gold',requires:'slam',exclusive:true,vals:{airMs:800,height:70,power:.8,radius:130,cooldownCut:.075},description:'\'내려찍기\'에 맞은 일반 적이 0.8초간 {text=공중에 뜨며 기절합니다}. 떨어질 때 주변에 {atk=80%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'doubleTremor',tree:'titan',name:'겹치는 진동',tier:'prismatic',requires:'slam',exclusive:true,vals:{delayMs:2000,radiusScale:1.5,power:2,cooldownCut:.1},description:'내려찍은 2초 뒤 같은 자리가 한 번 더 울려 {text=1.5배 넓은} {range}에 {atk=200%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'openWound',tree:'lance',name:'벌어진 상처',tier:'silver',requires:'crossScar',exclusive:true,vals:{bleedBonus:.6,vuln:.15,cooldownCut:.05},description:'\'십자참\'의 출혈 피해가 {damage=60%} 늘어나고, {text=출혈 중인 적이 받는 모든 피해가} {def=15%} 늘어납니다.\n{cd=-5%}'},
  {id:'chainStroke',tree:'lance',name:'연속 긋기',tier:'silver',requires:'crossScar',exclusive:true,vals:{length:.4,cooldownCut:.05},description:'\'십자참\'의 {text=줄 길이가 40% 늘어납니다}. 십자참의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'crossBurst',tree:'lance',name:'교점 폭발',tier:'silver',requires:'crossScar',exclusive:true,vals:{power:.45,radius:115,icdMs:1000,cooldownCut:.05},description:'출혈 중인 적을 내 검으로 맞히면 적 주변에 {text=폭발이 일어나} {atk=45%} 피해를 줍니다(적마다 1초에 1회).\n{cd=-5%}'},
  {id:'carvedX',tree:'lance',name:'새겨진 X',tier:'gold',requires:'crossScar',exclusive:true,vals:{durationMs:4000,power:1.0,radius:130,cooldownCut:.075},description:'\'십자참\'에 맞은 적에게 4초 동안 X 표식이 남습니다. 표식이 남은 적을 내 검으로 베면 표식이 터지며 주변에 {atk=100%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'rescar',tree:'lance',name:'덧그은 흉터',tier:'gold',requires:'crossScar',exclusive:true,vals:{power:.6,delayMs:150,cooldownCut:.075},description:'\'십자참\'으로 {text=적을 처치하면 그 자리에 0.6배 피해로 한 번 더 발동합니다}. 추가 십자참은 연쇄되지 않습니다.\n{cd=-7.5%}'},
  {id:'critRhythmCross',tree:'storm',name:'치명의 리듬',tier:'prismatic',requires:'crossScar',exclusive:true,vals:{critChance:.5,buffMs:5000,refundPct:.15},description:'\'십자참\'을 시전하면 5초간 검 치명타 확률이 {swordCrit=50%} 높아지고, {text=검 치명타마다 십자참의 남은 대기시간이 15% 줄어듭니다}.'},
  {id:'lingeringScar',tree:'lance',name:'남는 검흔',tier:'gold',requires:'crossScar',exclusive:true,vals:{durationMs:3000,everyMs:500,power:.125,slow:.3,slowMs:600,cooldownCut:.075},description:'\'십자참\'이 {text=3초 동안 남아 지나가는 적에게} 0.5초마다 {atk=12.5%} 피해를 줍니다. 남은 검흔에 닿은 적은 {slow=70%} 느려집니다.\n{cd=-7.5%}'},
  {id:'crossExecution',tree:'lance',name:'처형 표식',tier:'prismatic',requires:'crossScar',exclusive:true,vals:{hpBelow:.25,bossDamage:2,refundPct:.3,cooldownCut:.1},description:'\'십자참\'이 {text=남은 체력이 25%를 넘지 않는 일반·정예 적을 처형하고} 남은 대기시간을 30% 줄입니다. 보스에게 {damage=2배} 피해를 줍니다.\n{cd=-10%}'},
  {id:'thousandScars',tree:'lance',name:'천 갈래 검흔',tier:'transcendent',requires:'crossScar',exclusive:true,vals:{targets:3,damageScale:1.3,range:520},description:'\'십자참\'이 {text=가까운 적 최대 3명에게 동시에 그어지고} 각 줄이 {damage=1.3배} 피해를 줍니다.'},
  {id:'embeddedNeedles',tree:'lance',name:'박힌 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{durationMs:3000,max:6,power:.15,cooldownCut:.075},description:'\'바늘비\'가 {text=적에게 3초간 바늘을 남깁니다}(적마다 최대 6개). {text=검으로 맞혀 바늘을 빼면} 바늘당 {atk=15%} 추가 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'heavyNeedles',tree:'titan',name:'묵직한 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{damage:.3,cooldownCut:.075},description:'\'바늘비\'가 {text=적을 밀쳐내지 않는 대신} 피해가 {damage=30%} 늘어납니다. 바늘비의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'returningNeedles',tree:'lance',name:'돌아오는 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{delayMs:1000,power:.25,cooldownCut:.075},description:'\'바늘비\' 발사 1초 뒤 {text=같은 경로로 바늘이 돌아오며} 경로의 적에게 {atk=25%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'piercingNeedles',tree:'lance',name:'꿰뚫는 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{lenScale:1.35,perEnemy:.1,maxBonus:.3,cooldownCut:.075},description:'\'바늘비\'가 적을 관통하고 사거리가 35% 늘어납니다. {text=관통한 적 하나당 다음 적에게} {damage=10%} 피해를 더 줍니다(최대 30%).\n{cd=-7.5%}'},
  {id:'homingNeedles',tree:'lance',name:'유도 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{damage:.1,range:500,cooldownCut:.075},description:'\'바늘비\'의 각 바늘이 {text=발사 순간 가장 가까운 적을 향해 자동 조준되며} 피해가 {damage=10%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'needleDownpour',tree:'lance',name:'바늘 폭우',tier:'prismatic',requires:'needleRain',exclusive:true,vals:{casts:3,extraNeedles:7,power:.45,maxHitsPerEnemy:4,radius:65,areaRadius:220,staggerMs:50,delayMs:400,cooldownCut:.1},description:'세 번째 \'바늘비\'마다 마지막 발사에 {text=바늘이 7개 늘고} 넓게 떨어집니다. 바늘마다 {atk=45%} 피해를 주며, 적 하나에 최대 4번 적중합니다.\n{cd=-10%}'},
  {id:'threadBind',tree:'lance',name:'실 꿰기',tier:'prismatic',requires:'needleRain',exclusive:true,vals:{max:100,durationMs:2000,share:.15,cooldownCut:.1},description:'\'바늘비\'가 {text=적을 2초간 실로 묶습니다}. 묶인 적이 {text=받은 피해의 15%를 나머지 묶인 적에게} 한 번 전달합니다.\n{cd=-10%}'},
  {id:'needleCurtain',tree:'lance',name:'바늘 장막',tier:'gold',requires:'needleRain',exclusive:true,vals:{extraNeedles:5,arcDeg:90,cooldownCut:.075},description:'\'바늘비\'의 바늘이 5개 늘어나고 {text=앞쪽 90도 부채꼴로 한꺼번에 쏩니다}. 바늘에 닿은 {text=적 투사체를 막습니다}.\n{cd=-7.5%}'},
  {id:'endlessRain',tree:'lance',name:'그치지 않는 비',tier:'transcendent',requires:'needleRain',exclusive:true,vals:{intervalMs:200,power:.25,range:420,movement:.75},description:'{text=사거리 안에 적이 있으면 0.2초마다} 가장 가까운 적에게 바늘을 계속 쏴 {atk=25%} 피해를 줍니다. 바늘을 쏘는 동안 {speed=0.75배}로 줄어듭니다.'},
  {id:'russianNeedles',tree:'lance',name:'러시안 바늘비',tier:'silver',requires:'needleRain',exclusive:true,vals:{extraNeedles:1,perNeedles:6,specialDamage:2,stunMs:1000,cooldownCut:.05},description:'\'바늘비\'의 바늘이 1개 늘어나며, {text=6발마다 무작위 1개가 특수 바늘이 되어} {damage=2배} 피해를 주고, 맞은 적을 1초 동안 기절시킵니다.\n{cd=-5%}'},
  {id:'wildBoomerang',tree:'storm',name:'야바위 부메랑',tier:'gold',requires:'boomerang',exclusive:true,vals:{goldDamage:1.3,goldCrystalXp:8,goldMaxCrystals:3,giantSize:1.3,giantStunMs:1000,dudSize:.7,dudRefund:.5,cooldownCut:.075},description:'\'부메랑\'을 {text=던질 때마다} 무작위 효과를 얻습니다.\n{detail=황금|부메랑이 {text=1.3배 피해}를 주고, 적중하면 경험치 결정을 떨어뜨립니다({text=최대 3개}).} · {detail=거대|부메랑이 1.3배 커지고 적을 {text=1초 동안 기절}시킵니다.} · {detail=불발|부메랑 크기가 0.7배가 되고 {text=남은 대기시간이 절반}으로 줄어듭니다.}\n{cd=-7.5%}'},
  {id:'iaidoFocus',tree:'resolve',name:'정신 집중',tier:'gold',requires:'iaido',exclusive:true,vals:{damageCut:.75,cooldownCut:.075},description:'\'발도\'를 {text=준비하는 동안} 피해를 {guard=75%} 방어합니다. 발도의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'quietSheath',tree:'lance',name:'고요한 칼집',tier:'silver',requires:'iaido',exclusive:true,vals:{idleMs:3000,damage:.3,cooldownCut:.05},description:'{text=3초 동안 피해를 받지 않았다면} 다음 \'발도\'의 피해가 {damage=30%} 늘어납니다. 발도의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'iaidoTrail',tree:'lance',name:'남은 칼자국',tier:'silver',requires:'iaido',exclusive:true,vals:{durationMs:2000,intervalMs:500,power:.2,cooldownCut:.05},description:'\'발도\'가 지나간 선에 {text=2초 동안 칼자국이 남아} 0.5초마다 {atk=20%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'iaidoCircle',tree:'lance',name:'사방 발도',tier:'gold',requires:'iaido',exclusive:true,offerConflicts:['iaidoBlink'],vals:{radius:260,powerScale:.7,cooldownCut:.075},description:'\'발도\'가 앞쪽 대신 {text=내 주위 원형으로 벱니다}. 피해는 {damage=0.7배}가 됩니다. 발도의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'iaidoCharge',tree:'lance',name:'모아 베기',tier:'gold',requires:'iaido',exclusive:true,vals:{chargeMs:1100,lenScale:1.5,wScale:.6,powerScale:2,cooldownCut:.075},description:'\'발도\'의 {text=준비 시간이 1.1초로 늘어나는 대신} {text=폭이 0.6배로 좁아지고 길이가 1.5배로 길어지며} {damage=2배} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'iaidoCounter',tree:'resolve',name:'반격 발도',tier:'prismatic',requires:'iaido',exclusive:true,vals:{damageScale:1.25,cooldownCut:.1},description:'\'발도\'를 준비하는 동안 {text=공격을 받으면 그 공격을 막고 즉시 공격한 적 방향으로} {damage=1.25배} 발도를 날립니다.\n{cd=-10%}'},
  {id:'iaidoChain',tree:'lance',name:'일섬 연계',tier:'prismatic',requires:'iaido',exclusive:true,vals:{delayMs:200,powerScale:.5,cooldownCut:.1},description:'\'발도\'로 {text=적을 처치하면 0.2초 뒤 가장 가까운 적 방향으로} {damage=0.5배} 위력의 발도가 한 번 더 나갑니다(시전당 1회).\n{cd=-10%}'},
  {id:'iaidoTimeSlow',tree:'storm',name:'멈춘 시간',tier:'prismatic',requires:'iaido',exclusive:true,vals:{slow:.2,radius:360,cooldownCut:.1},description:'\'발도\'를 준비하는 동안 {text=주변 적이} {slow=80%} 느려집니다. 발도의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'iaidoQuickDraw',tree:'lance',name:'쾌속 발도',tier:'silver',requires:'iaido',exclusive:true,vals:{prepCut:.4,speed:.25,speedMs:2000,cooldownCut:.05},description:'\'발도\'의 {text=준비 시간이 40% 줄어들고}, 발도 직후 2초 동안 {speed=25%} 빨라집니다.\n{cd=-5%}'},
  {id:'needleFrostTip',tree:'lance',name:'서리 바늘',tier:'silver',requires:'needleRain',exclusive:true,vals:{extraNeedles:1,slow:.7,slowMs:2500,cooldownCut:.05},description:'\'바늘비\'의 바늘이 1개 늘어나고, {text=맞은 적을 2.5초 동안} {slow=30%} 느리게 합니다.\n{cd=-5%}'},
  {id:'crossWideCut',tree:'lance',name:'넓은 검흔',tier:'silver',requires:'crossScar',exclusive:true,vals:{widthScale:1.45,slow:.6,slowMs:2000,cooldownCut:.05},description:'\'십자참\'의 {text=검흔 폭이 45% 넓어지고}, 교차점에 맞은 적은 2초 동안 {slow=40%} 느려집니다. 십자참의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'parryRecovery',tree:'resolve',name:'방어의 숨결',tier:'silver',requires:'parryStance',exclusive:true,vals:{healPct:.03,shield:.05,shieldMs:3000,cooldownCut:.05},description:'\'받아치기\'가 발동하면 {hp=3%}를 회복하고, 끝날 때 3초 동안 {shield=5%}를 얻습니다.\n{cd=-5%}'},
  {id:'decoyIronStuffing',tree:'resolve',name:'단단한 솜',tier:'silver',requires:'decoy',exclusive:true,vals:{hpBonus:.5,decoyGuard:.25,cooldownCut:.05},description:'\'인형 소환\'의 {text=인형 최대 체력이 +50% 늘어나고}, 인형이 받는 피해를 {guard=25%} 방어합니다.\n{cd=-5%}'},
  {id:'decoySwiftEscape',tree:'storm',name:'도주용 인형',tier:'silver',requires:'decoy',exclusive:true,vals:{speed:.25,speedMs:3500,shield:.06,shieldMs:3000,cooldownCut:.05},description:'\'인형 소환\'을 쓰면 3.5초 동안 {speed=1.25배} 빨라지고, 3초 동안 {shield=6%}를 얻습니다.\n{cd=-5%}'},
  {id:'bloodFuelThickSkin',tree:'resolve',name:'응고된 피',tier:'silver',requires:'bloodFuel',exclusive:true,vals:{damageCut:.15,cooldownCut:.05},description:'\'피의 연료\'가 켜진 동안 피해를 {guard=15%} 방어하고 {text=밀려나지 않습니다}. 피의 연료의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'bloodFuelFreshStart',tree:'resolve',name:'첫 수혈',tier:'silver',requires:'bloodFuel',exclusive:true,vals:{healPct:.06,cooldownCut:.05},description:'\'피의 연료\'를 쓰면 즉시 {hp=6%}를 회복하고, {text=걸려 있던 둔화와 속박이 풀립니다}. 피의 연료의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'veilMendFinish',tree:'resolve',name:'검막 회생',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{damageCut:.1,healPct:.05,cooldownCut:.05},description:'\'검막\'이 유지되는 동안 피해를 {guard=10%} 방어합니다. {text=검막이 끝날 때 보호막이 남아 있으면} {hp=5%}를 회복합니다.\n{cd=-5%}'},
  {id:'iaidoSheathGuard',tree:'resolve',name:'납도 호흡',tier:'silver',requires:'iaido',exclusive:true,vals:{shield:.07,shieldMs:3000,eliteRefund:.15,cooldownCut:.05},description:'\'발도\'로 적을 맞히면 3초 동안 {shield=7%}를 얻습니다. {text=보스나 정예를 맞히면} 발도의 남은 재사용 대기시간이 {cd=15%} 추가로 감소합니다.\n{cd=-5%}'},
  {id:'wallShelter',tree:'resolve',name:'방벽의 숨결',tier:'silver',requires:'swordWall',exclusive:true,vals:{shield:.08,shieldMs:3000,perBlockRefund:.04,maxRefund:.32,cooldownCut:.05},description:'\'검벽\'을 세우면 3초 동안 {shield=8%}를 얻습니다. {text=벽이 적이나 적 투사체를 막을 때마다} 검벽의 남은 재사용 대기시간이 {cd=4%} 줄어납니다(최대 32%).\n{cd=-5%}'},
  {id:'bloodFuelBleedEdge',tree:'lance',name:'혈흔 검신',tier:'silver',requires:'bloodFuel',exclusive:true,vals:{length:.15,bleedPower:.25,bleedMs:3000,cooldownCut:.05},description:'\'피의 연료\'가 켜진 동안 검이 {len=15%} 길어지고, 검에 맞은 적은 3초 동안 매초 {atk=25%} 출혈 피해를 받습니다.\n{cd=-5%}'},
  {id:'iaidoDeepCut',tree:'lance',name:'깊은 베기',tier:'silver',requires:'iaido',exclusive:true,vals:{vuln:.15,vulnMs:4000,bleedPower:.25,bleedMs:3000,cooldownCut:.05},description:'\'발도\'에 맞은 적은 4초 동안 받는 피해가 {def=15%} 늘어나고, {text=3초 동안 매초} {atk=25%} 출혈 피해를 받습니다.\n{cd=-5%}'},
  {id:'sawArmorShred',tree:'lance',name:'톱니 마모',tier:'silver',requires:'sawThrow',exclusive:true,vals:{vulnPerStack:.05,maxStacks:3,vulnMs:3000,cooldownCut:.05},description:'\'톱날 투척\'에 맞은 적은 3초 동안 받는 피해가 {def=5%} 늘어납니다(최대 3회). 톱날 투척의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'crossBloodSip',tree:'resolve',name:'검흔 흡혈',tier:'silver',requires:'crossScar',exclusive:true,vals:{healPerHit:.01,maxHealPerCast:.03,bleedRefundMs:400,cooldownCut:.05},description:'\'십자참\'으로 적을 맞히면 적 1명당 {hp=1%}를 회복합니다(시전당 최대 3%). {text=이미 출혈 중인 적을 맞히면} 십자참의 남은 재사용 대기시간이 {cd=0.4초} 줄어듭니다(시전당 1회).\n{cd=-5%}'},
  {id:'decoyRecycle',tree:'resolve',name:'재활용 솜뭉치',tier:'silver',requires:'decoy',exclusive:true,vals:{healPct:.04,breakRefund:.2,icdMs:1000,cooldownCut:.05},description:'인형이 부서지면 {hp=4%}를 회복하고 \'인형 소환\'의 남은 재사용 대기시간이 {cd=20%} 감소합니다(1초마다).\n{cd=-5%}'},
  {id:'needleCritVolley',tree:'lance',name:'급소 바늘',tier:'silver',requires:'needleRain',exclusive:true,vals:{critChance:.08,perNeedle:.08,refundMs:200,maxProcsPerCast:5,cooldownCut:.05},description:'\'바늘비\'의 바늘을 발사할 때마다 {crit=8%}씩 치명타 확률이 늘어납니다. {text=바늘비가 치명타로 적중하면} 바늘비의 남은 재사용 대기시간이 {cd=0.2초} 줄어듭니다(시전당 최대 5회).\n{cd=-5%}'},
  {id:'parryWeakPoint',tree:'resolve',name:'빈틈 포착',tier:'silver',requires:'parryStance',exclusive:true,vals:{vuln:.2,damageMinus:.2,durationMs:3500,cooldownCut:.05},description:'\'받아치기\'의 반격에 맞은 적은 3.5초 동안 받는 피해가 {def=20%} 늘어나고, 그 적이 주는 피해가 {damage_minus=20%} 줄어듭니다.\n{cd=-5%}'},
  {id:'decoyThorns',tree:'titan',name:'가시 인형',tier:'silver',requires:'decoy',exclusive:true,vals:{power:.45,slow:.75,slowMs:2000,icdMs:800,cooldownCut:.05},description:'인형을 공격한 적에게 {atk=45%} 피해를 되돌려 주고, 2초 동안 {slow=25%} 느리게 합니다(적마다 0.8초).\n{cd=-5%}'},
  {id:'decoyBackstab',tree:'lance',name:'시선 분산',tier:'silver',requires:'decoy',exclusive:true,vals:{radius:280,vuln:.18,swordBonus:.1,cooldownCut:.05},description:'인형 주변의 적이 받는 피해가 {def=18%} 늘어납니다. 인형이 서 있는 동안 내 검 피해가 {sword=10%} 늘어납니다.\n{cd=-5%}'},
  {id:'decoyWideTaunt',tree:'resolve',name:'시선 강탈',tier:'silver',requires:'decoy',exclusive:true,vals:{tauntRadiusScale:1.4,slow:.6,slowMs:1500,slowRadius:280,cooldownCut:.05},description:'\'인형 소환\'의 {text=적 유인 범위가 40% 넓어지고}, 인형이 세워질 때 주변 적을 1.5초 동안 {slow=40%} 느리게 합니다. 인형 소환의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'bloodFuelOverfill',tree:'resolve',name:'선혈 방벽',tier:'silver',requires:'bloodFuel',exclusive:true,vals:{share:.5,maxShield:.15,shieldMs:5000,cooldownCut:.05},description:'\'피의 연료\'로 최대 체력을 넘겨 회복한 양의 절반만큼 5초 동안 최대 {shield=15%}까지 보호막을 얻습니다. 피의 연료의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'bloodFuelSiphonCd',tree:'lance',name:'혈액 순환',tier:'silver',requires:'bloodFuel',exclusive:true,vals:{bossHits:4,refundMs:500,maxRefundMs:5000,cooldownCut:.05},description:'\'피의 연료\'가 켜진 동안 {text=적을 처치하거나 보스·정예를 4번 맞힐 때마다} 피의 연료의 남은 재사용 대기시간이 {cd=0.5초} 줄어듭니다(시전당 최대 5초).\n{cd=-5%}'},
  {id:'veilChillRim',tree:'resolve',name:'서리 검막',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{slow:.7,damageMinus:.15,durationMs:2000,cooldownCut:.05},description:'\'검막\'이 유지되는 동안 검에 맞은 적은 2초 동안 {slow=30%} 느려지고, 그 적이 주는 피해가 {damage_minus=15%} 줄어듭니다.\n{cd=-5%}'},
  {id:'veilHitRefund',tree:'lance',name:'칼날 충전',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{refundMs:200,maxRefundMs:3000,cooldownCut:.05},description:'\'검막\'이 유지되는 동안 {text=검으로 적을 맞힐 때마다} 검막의 남은 재사용 대기시간이 {cd=0.2초} 줄어듭니다(시전당 최대 3초).\n{cd=-5%}'},
  {id:'needleSplinter',tree:'lance',name:'파편 바늘',tier:'gold',requires:'needleRain',exclusive:true,vals:{hitsToTrigger:1,radius:120,power:.3,icdMs:500,cooldownCut:.075},description:'\'바늘비\'가 {text=적을 맞히면} 주변에 파편이 터져 {atk=30%} 피해를 줍니다(적마다 0.5초).\n{cd=-7.5%}'},
  {id:'parryCritCounter',tree:'lance',name:'일섬 받아치기',tier:'gold',requires:'parryStance',exclusive:true,vals:{critChance:.15,critDamage:.25,buffMs:4000,cooldownCut:.075},description:'\'받아치기\'의 반격이 {text=확정 치명타}로 적중합니다. 받아치기가 발동하면 4초 동안 치명타 확률이 {crit=15%} 높아지고 치명타 피해가 {critDmg=25%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'crossGravitySnap',tree:'lance',name:'교점 결속',tier:'gold',requires:'crossScar',exclusive:true,vals:{pull:380,centerPower:.65,centerRadius:95,cooldownCut:.075},description:'\'십자참\'이 {text=검흔에 닿은 일반 적을 교차점으로 끌어당기고}, 교차점의 모든 적에게 {atk=65%} 추가 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'crossSearingX',tree:'storm',name:'작열 검흔',tier:'gold',requires:'crossScar',exclusive:true,vals:{burnPower:.3,burnMs:3000,dualDotMult:1.3,cooldownCut:.075},description:'\'십자참\'에 맞은 적은 3초 동안 매초 {atk=30%} 화상 피해를 받습니다. {text=출혈과 화상이 함께 걸린 적에게는} 십자참이 {damage=1.3배} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'crossRupture',tree:'lance',name:'출혈 파열',tier:'gold',requires:'crossScar',exclusive:true,vals:{extraBleedMs:1000,detonateScale:1.2,icdMs:3000,cooldownCut:.075},description:'\'십자참\'의 출혈 지속시간이 1초 늘어납니다. {text=출혈 중인 적을 십자참으로 맞히면} 남은 출혈 피해를 1.2배로 즉시 한꺼번에 주고 출혈을 새로 겁니다(적마다 3초).\n{cd=-7.5%}'},
  {id:'decoyBladeSpin',tree:'storm',name:'검 든 인형',tier:'gold',requires:'decoy',exclusive:true,vals:{blades:2,power:.35,lengthScale:.65,cooldownCut:.075},description:'인형 주위에 {text=작은 검 2자루가 돌아} 닿은 적에게 {atk=35%} 피해를 줍니다. \'인형 소환\'의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'decoyFireworks',tree:'storm',name:'불꽃 인형',tier:'gold',requires:'decoy',exclusive:true,vals:{hitsToProc:3,power:.55,burnPower:.25,burnMs:3000,radius:200,icdMs:1000,cooldownCut:.075},description:'인형이 {text=공격을 3번 받을 때마다} 주변에 불꽃을 터뜨려 {atk=55%} 피해를 주고, 3초 동안 매초 {atk=25%} 화상 피해를 줍니다(인형마다 1초).\n{cd=-7.5%}'},
  {id:'decoyCritBait',tree:'lance',name:'허수아비 급소',tier:'gold',requires:'decoy',exclusive:true,vals:{critChance:.15,critDamage:.3,decoyHealPct:.05,radius:280,icdMs:1000,cooldownCut:.075},description:'인형이 서 있는 동안 치명타 확률이 {crit=15%} 높아집니다. {text=인형 주변의 적에게 치명타가 적중하면} 치명타 피해가 {critDmg=30%} 늘어나고 인형이 {hp=5%}를 회복합니다(1초마다).\n{cd=-7.5%}'},
  {id:'decoySoulLink',tree:'resolve',name:'대신 맞는 인형',tier:'gold',requires:'decoy',exclusive:true,vals:{transferShare:.3,spinPerProc:.15,maxSpin:.45,buffMs:2000,cooldownCut:.075},description:'인형이 서 있는 동안 {text=내가 받는 피해의 30%를 인형이 대신 받습니다}. 인형이 대신 피해를 받을 때마다 2초 동안 검이 {spin=15%} 빨리 돕니다(최대 45%).\n{cd=-7.5%}'},
  {id:'bloodFuelCritFrenzy',tree:'lance',name:'혈광 치명',tier:'gold',requires:'bloodFuel',exclusive:true,vals:{critChance:.15,critDamage:.25,critHealMult:1.5,cooldownCut:.075},description:'\'피의 연료\'가 켜진 동안 치명타 확률이 {crit=15%} 높아지고 치명타 피해가 {critDmg=25%} 늘어납니다. {text=피의 연료 중 치명타로 준 피해는} 체력 회복량이 1.5배가 됩니다.\n{cd=-7.5%}'},
  {id:'bloodFuelExtendKill',tree:'storm',name:'혈기 연장',tier:'gold',requires:'bloodFuel',exclusive:true,vals:{bossHits:5,extendMs:400,maxExtendMs:3200,cooldownCut:.075},description:'\'피의 연료\'가 켜진 동안 {text=적을 처치하거나 보스·정예를 5번 맞힐 때마다} 지속시간이 0.4초 늘어납니다(시전당 최대 3.2초).\n{cd=-7.5%}'},
  {id:'bloodFuelCrimsonWave',tree:'storm',name:'선혈 파동',tier:'gold',requires:'bloodFuel',exclusive:true,vals:{healStep:.05,power:1.1,radius:220,vuln:.15,vulnMs:3000,icdMs:1000,cooldownCut:.075},description:'\'피의 연료\'의 회복량이 최대 체력의 5% 쌓일 때마다(초과 회복 포함) {text=주변에 선혈 파동이 퍼져} {atk=110%} 피해를 주고, 맞은 적이 3초 동안 받는 피해가 {def=15%} 늘어납니다(1초마다).\n{cd=-7.5%}'},
  {id:'bloodFuelBerserk',tree:'titan',name:'붉은 광기',tier:'gold',requires:'bloodFuel',exclusive:true,vals:{maxExtraDamage:.4,minHpRatio:.3,lowHpThreshold:.5,spin:.25,cooldownCut:.075},description:'체력이 낮을수록 \'피의 연료\'의 피해 증가량이 커져, {text=체력 30% 이하일 때} 최대 {damage=40%} 더 늘어납니다. 피의 연료 중 체력이 50% 이하이면 검이 {spin=25%} 빨리 돕니다.\n{cd=-7.5%}'},
  {id:'bloodFuelVampOrb',tree:'storm',name:'혈구 공전',tier:'gold',requires:'bloodFuel',exclusive:true,vals:{count:4,power:.5,rehitMs:500,respawnMs:1500,orbitRadius:115,cooldownCut:.075},description:'\'피의 연료\'가 켜진 동안 {text=피의 구슬 4개가 내 주위를 돌며 적 투사체를 막고}, 닿은 적에게 {atk=50%} 피해를 줍니다(적마다 0.5초). 투사체를 막은 구슬은 1.5초 뒤 다시 생깁니다.\n{cd=-7.5%}'},
  {id:'sawLinger',tree:'storm',name:'오래 머무는 날',tier:'gold',requires:'sawThrow',exclusive:true,vals:{extraTicks:4,extraMs:1200,cooldownCut:.075},description:'톱날이 머무는 시간이 1.2초 늘어나 {text=적을 네 번 더 타격합니다}. \'톱날 투척\'의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'sawRoll',tree:'storm',name:'굴러가는 톱날',tier:'silver',requires:'sawThrow',exclusive:true,vals:{durationMs:1000,everyMs:300,power:.2,speed:240,cooldownCut:.05},description:'머무는 시간이 끝나면 톱날이 {text=앞으로 1초 동안 천천히 굴러가며} 닿은 적에게 0.3초마다 {atk=20%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'sawReturn',tree:'storm',name:'돌아오는 톱날',tier:'silver',requires:'sawThrow',exclusive:true,vals:{power:.75,width:70,cooldownCut:.05},description:'톱날이 사라질 때 {text=내게 돌아오며 경로의 적에게} {atk=75%} 피해를 줍니다. \'톱날 투척\'의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'sawBounce',tree:'storm',name:'튕기는 톱날',tier:'gold',requires:'sawThrow',exclusive:true,vals:{bounces:3,power:.35,range:320,speed:900,cooldownCut:.075},description:'톱날이 적에게 닿으면 {text=가까운 적 사이를 최대 3번 튕기며} {atk=35%} 피해를 준 뒤 마지막 자리에 머뭅니다.\n{cd=-7.5%}'},
  {id:'sawRecallSlide',tree:'storm',name:'끌어오는 톱날',tier:'gold',requires:'sawThrow',exclusive:true,vals:{durationMs:900,everyMs:300,power:.28,cooldownCut:.075},description:'머무는 시간이 끝나면 톱날이 0.9초 동안 {text=내 쪽으로 미끄러져 오며} 경로의 적에게 0.3초마다 {atk=28%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'sawGrow',tree:'titan',name:'검으로 키우기',tier:'gold',requires:'sawThrow',exclusive:true,vals:{sizeScale:1.5,extraTicks:3,extraMs:1000,cooldownCut:.075},description:'머무는 톱날에 {text=내 검이 닿으면 톱날 크기가 1.5배가 되고} 머무는 시간이 1초 늘어납니다(톱날마다 1회).\n{cd=-7.5%}'},
  {id:'sawBleed',tree:'lance',name:'톱니 출혈',tier:'prismatic',requires:'sawThrow',exclusive:true,vals:{power:.1,maxStacks:4,durationMs:4000,cooldownCut:.1},description:'톱날이 {text=적을 맞힐 때마다 출혈을 1중첩 쌓습니다}(최대 4회). 출혈은 4초 동안 중첩마다 매초 {atk=10%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'sawPierce',tree:'lance',name:'관통 회전톱',tier:'gold',requires:'sawThrow',exclusive:true,vals:{rangeScale:2,everyMs:100,power:.23,speed:520,cooldownCut:.075},description:'톱날이 멈추지 않고 던진 방향으로 {text=기본 거리의 2배까지 관통해 날아가며} 경로의 적에게 0.1초마다 {atk=23%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'sawNest',tree:'titan',name:'톱날 둥지',tier:'prismatic',requires:'sawThrow',exclusive:true,vals:{casts:2,sizeScale:2,powerScale:1.5,durationMs:3000,cooldownCut:.1},description:'\'톱날 투척\'을 {text=2번 쓸 때마다 크기 2배}, {damage=1.5배}의 거대한 톱날이 나가 3초 동안 머물며 갈아냅니다.\n{cd=-10%}'},
  {id:'parryPerfectBeat',tree:'lance',name:'칼끝 박자',tier:'silver',requires:'parryStance',exclusive:true,vals:{windowMs:200,damageScale:1.5,cooldownCut:.05},description:'\'받아치기\' 발동 후 0.2초 안에 추가로 받은 공격에는 {damage=1.5배} 피해로 반격합니다.\n{cd=-5%}'},
  {id:'parryStride',tree:'lance',name:'받아치기 발걸음',tier:'silver',requires:'parryStance',exclusive:true,vals:{speed:.3,durationMs:1000,cooldownCut:.05},description:'\'받아치기\'가 발동하면 {text=1초 동안} {speed=1.3배} 빨라집니다. 받아치기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'ironStance',tree:'resolve',name:'철벽 자세',tier:'silver',requires:'parryStance',exclusive:true,vals:{cooldownCut:.05},description:'\'받아치기\' 동안 {text=밀려나지 않고 기절과 둔화에 걸리지 않습니다}. 받아치기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'parryShotReflect',tree:'resolve',name:'투사체 반사',tier:'gold',requires:'parryStance',exclusive:true,vals:{power:1,speed:600,flightMs:1800,radius:55,cooldownCut:.075},description:'적 투사체에 {text=맞기 직전} 준비된 \'받아치기\'가 자동 발동합니다. 받아치기 중 닿은 {text=투사체를 되돌려 쏜 적에게} {atk=100%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'parryExtend',tree:'resolve',name:'이어지는 막기',tier:'gold',requires:'parryStance',exclusive:true,vals:{extendMs:500,cooldownCut:.075},description:'\'받아치기\' {text=지속시간이 0.5초 늘어납니다}. 받아치기의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'parryRage',tree:'titan',name:'쌓이는 분노',tier:'gold',requires:'parryStance',exclusive:true,vals:{damage:.075,maxStacks:5,durationMs:3000,cooldownCut:.075},description:'\'받아치기\' {text=반격에 맞은 적 1명당} 3초 동안 검 피해가 {sword=7.5%} 늘어납니다(최대 37.5%).\n{cd=-7.5%}'},
  {id:'parryDance',tree:'storm',name:'반격 검무',tier:'gold',requires:'parryStance',exclusive:true,vals:{durationMs:800,spin:1.5,cooldownCut:.075},description:'\'받아치기\' 반격이 발동하면 0.8초 동안 검이 {spin=1.5배} 빨리 돌고, {text=받아치기가 끝나면 0.8초 동안 무적이 됩니다}.\n{cd=-7.5%}'},
  {id:'parryPayback',tree:'resolve',name:'되갚음',tier:'prismatic',requires:'parryStance',exclusive:true,vals:{share:1.5,cap:3,radius:240,cooldownCut:.1},description:'\'받아치기\'가 끝나면 {text=그동안 줄인 피해의 150%를 주변 적에게 돌려줍니다}(최대 {atk=300%}).\n{cd=-10%}'},
  {id:'parryAbsolute',tree:'resolve',name:'절대 패링',tier:'transcendent',requires:'parryStance',exclusive:true,vals:{power:3,stunMs:3000,bossStunMs:1500,refund:.5,range:320},description:'\'받아치기\'로 {text=처음 막은 보스·정예의 공격을 끊고} {atk=300%} 피해를 줍니다. 정예는 3초, 보스는 1.5초 기절하며, 받아치기의 남은 대기시간이 절반으로 줄어듭니다.'},
  {id:'rearWall',tree:'resolve',name:'등 뒤 검벽',tier:'silver',requires:'swordWall',exclusive:true,vals:{lenScale:1.3,cooldownCut:.05},description:'\'검벽\'을 앞쪽 대신 {text=이동 반대쪽에 세우고} 검벽의 길이가 +30% 늘어납니다.\n{cd=-5%}'},
  {id:'roundWall',tree:'resolve',name:'둥근 검벽',tier:'gold',requires:'swordWall',exclusive:true,vals:{durationMs:2000,radius:120,cooldownCut:.075},description:'\'검벽\'이 {text=직선 대신 2초 동안 내 주위를 원형으로 감쌉니다}. 검벽의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'wallPinStun',tree:'titan',name:'벽면 충격',tier:'silver',requires:'swordWall',exclusive:true,vals:{power:.6,stunMs:1000,windowMs:700,minSpeed:140,cooldownCut:.05},description:'\'검벽\'에 밀려난 적이 {text=맵 경계나 다른 검벽에 부딪히면} {atk=60%} 피해를 받고 1초 동안 기절합니다(검벽당 적별 1회).\n{cd=-5%}'},
  {id:'wallFortify',tree:'titan',name:'견고한 검벽',tier:'silver',requires:'swordWall',exclusive:true,vals:{extraMs:1500,damage:.35,cooldownCut:.05},description:'\'검벽\'의 {text=지속시간이 1.5초 늘어나고} 벽에 닿은 적에게 주는 피해가 {damage=35%} 늘어납니다. 검벽의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'wallAbsorb',tree:'resolve',name:'검벽 흡수',tier:'silver',requires:'swordWall',exclusive:true,vals:{refundMs:500,maxRefundMs:4000,cooldownCut:.05},description:'\'검벽\'이 {text=적 투사체를 막을 때마다} 검벽의 남은 재사용 대기시간이 {text=0.5초 줄어듭니다(검벽 한 번에 최대 4초)}.\n{cd=-5%}'},
  {id:'wallHold',tree:'resolve',name:'버티는 성벽',tier:'silver',requires:'swordWall',exclusive:true,vals:{extraMs:3000,cooldownCut:.05},description:'\'검벽\'의 {text=지속시간이 3초 늘어납니다}.\n{cd=-5%}'},
  {id:'sawRapidTeeth',tree:'storm',name:'고속 톱니',tier:'silver',requires:'sawThrow',exclusive:true,vals:{intervalCut:.25,cooldownCut:.05},description:'\'톱날 투척\'의 {text=타격 간격이 25% 짧아져} 같은 시간 동안 더 자주 벱니다. 톱날 투척의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'veilThickLayer',tree:'resolve',name:'두꺼운 검막',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{extraMs:1500,bonusShield:.08,cooldownCut:.05},description:'\'검막\'의 {text=지속시간이 1.5초 늘어나고}, 검막을 쓰면 {shield=8%}를 추가로 얻습니다. 검막의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'veilSwiftOrbit',tree:'storm',name:'경쾌한 검막',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{spin:.2,speed:.15,cooldownCut:.05},description:'\'검막\'이 유지되는 동안 검이 {spin=20%} 더 빨리 돌고 {speed=1.15배} 빨라집니다. 검막의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'veilLongBlade',tree:'titan',name:'검막 연장',tier:'silver',requires:'bladeVeil',exclusive:true,vals:{length:.2,swordDamage:.15,cooldownCut:.05},description:'\'검막\'이 유지되는 동안 검이 {len=20%} 길어지고 검 피해가 {sword=15%} 늘어납니다. 검막의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'veilCritEdge',tree:'lance',name:'예리한 검막',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{critChance:.15,critDamage:.25,shieldRestore:.015,icdMs:500,maxRestore:.09,cooldownCut:.075},description:'\'검막\'이 유지되는 동안 치명타 확률이 {crit=15%} 높아지고 치명타 피해가 {critDmg=25%} 늘어납니다. {text=검막 중 검 치명타가 적중하면} 보호막이 최대 체력의 1.5%만큼 채워집니다(0.5초마다, 시전당 최대 9%).\n{cd=-7.5%}'},
  {id:'veilShotClear',tree:'resolve',name:'탄막 장막',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{shieldPerClear:.02,maxRestore:.1,cooldownCut:.075},description:'\'검막\'이 유지되는 동안 {text=밀려나지 않고} 검에 닿은 적 투사체를 지웁니다. 투사체를 지울 때마다 보호막이 최대 체력의 2%만큼 채워집니다(시전당 최대 10%).\n{cd=-7.5%}'},
  {id:'veilRazorAura',tree:'storm',name:'칼날 장막',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{everyMs:500,power:.45,radius:190,bleedPower:.2,bleedMs:3000,cooldownCut:.075},description:'\'검막\'이 유지되는 동안 0.5초마다 주변 적에게 {atk=45%} 피해를 주고, 3초 동안 매초 {atk=20%} 출혈 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'veilRetaliateWave',tree:'titan',name:'검막 반발',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{power:.75,radius:220,push:700,icdMs:600,cooldownCut:.075},description:'\'검막\'의 {text=보호막으로 공격을 막을 때마다} 주변에 칼날 파동이 퍼져 {atk=75%} 피해를 주고 밀쳐냅니다(0.6초마다).\n{cd=-7.5%}'},
  {id:'veilShatterStun',tree:'titan',name:'산산조각 충격',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{power:1.2,radius:230,stunMs:1200,breakRefund:.2,cooldownCut:.075},description:'\'검막\'이 {text=깨지거나 끝날 때} 주변 적에게 {atk=120%} 피해를 주고 1.2초 동안 기절시킵니다. 보호막이 깨져 끝났다면 검막의 남은 재사용 대기시간이 {cd=20%} 감소합니다.\n{cd=-7.5%}'},
  {id:'veilOverloadSpin',tree:'storm',name:'흡수 가속',tier:'gold',requires:'bladeVeil',exclusive:true,vals:{spinPerBlock:.12,swordPerBlock:.08,maxStacks:5,cooldownCut:.075},description:'\'검막\'의 {text=보호막으로 공격을 막을 때마다} 검막이 끝날 때까지 검이 {spin=12%} 빨리 돌고 검 피해가 {sword=8%} 늘어납니다(최대 5회).\n{cd=-7.5%}'},
  {id:'wallBladeVolley',tree:'titan',name:'검벽 일제 사출',tier:'prismatic',requires:'swordWall',exclusive:true,vals:{everyMs:750,count:4,power:.55,len:340,width:40,cooldownCut:.1},description:'\'검벽\'이 서 있는 동안 {text=0.75초마다 벽 앞쪽으로 검기 4개를 쏴} 각각 {atk=55%} 피해를 줍니다(발사마다 적별 1회 적중).\n{cd=-10%}'},
  {id:'wallMirrorReflect',tree:'resolve',name:'거울 검벽',tier:'prismatic',requires:'swordWall',exclusive:true,vals:{reflectPower:1.1,speedScale:1.3,flightMs:1800,vuln:.2,vulnMs:3000,cooldownCut:.1},description:'\'검벽\'에 닿은 {text=적 투사체를 즉시 되돌려 보내} {atk=110%} 피해를 줍니다. 벽에 닿은 적은 3초 동안 받는 피해가 {def=20%} 늘어납니다.\n{cd=-10%}'},
  {id:'wallResonancePulse',tree:'storm',name:'공명 검벽',tier:'prismatic',requires:'swordWall',exclusive:true,vals:{power:.6,radius:170,icdMs:600,cooldownCut:.1},description:'\'검벽\'이 서 있는 동안 {text=내 검이 적을 맞힐 때마다 검벽 주변에 공명 파동이 퍼져} {atk=60%} 피해를 줍니다(0.6초마다).\n{cd=-10%}'},
  {id:'needleThunderArc',tree:'storm',name:'뇌전 바늘',tier:'prismatic',requires:'needleRain',exclusive:true,vals:{chainTargets:2,chainRange:220,chainPower:.4,chainIcdMs:200,vuln:.15,vulnMs:3000,cooldownCut:.1},description:'\'바늘비\'가 적중하면 {text=가까운 다른 적 최대 2명에게 번개가 튀어} 각각 {atk=40%} 피해를 줍니다(적마다 0.2초). 맞은 적은 3초 동안 받는 피해가 {def=15%} 늘어납니다.\n{cd=-10%}'},
  {id:'parryVortexBlade',tree:'storm',name:'반격 검풍진',tier:'prismatic',requires:'parryStance',exclusive:true,vals:{waveCount:3,spreadDeg:24,power:.9,len:360,width:46,otherCdCutMs:1000,maxProcsPerCast:3,cooldownCut:.1},description:'\'받아치기\'로 공격을 막을 때마다 공격한 적 방향으로 {text=검기 3갈래를 날려} 각각 {atk=90%} 피해를 주고, 다른 모든 스킬의 남은 재사용 대기시간이 {cd=1초} 줄어듭니다(시전당 최대 3회).\n{cd=-10%}'},
  {id:'crossDominoCut',tree:'lance',name:'연쇄 검흔',tier:'prismatic',requires:'crossScar',exclusive:true,vals:{maxTargets:2,range:380,powerScale:.7,soloBonusPower:.9,cooldownCut:.1},description:'\'십자참\'의 교차점에 적을 맞히거나 보스·정예를 맞히면, {text=주변 다른 적 최대 2명에게} {damage=0.7배} 위력의 십자참이 함께 그어집니다. {text=주변에 다른 적이 없으면} 대상에게 {atk=90%} 추가 피해를 줍니다(추가 십자참은 연쇄되지 않음).\n{cd=-10%}'},
  {id:'decoyBulletSponge',tree:'resolve',name:'탄막 인형',tier:'prismatic',requires:'decoy',exclusive:true,vals:{attractRadius:220,maxCharges:10,everyMs:2000,powerPerCharge:.3,range:460,width:44,cooldownCut:.1},description:'인형이 주변 {text=적 투사체를 끌어당겨 대신 맞으며}, 공격이나 투사체를 막을 때마다 힘을 모읍니다(최대 10회). 2초마다 모은 힘을 써서 가장 가까운 적에게 광선을 쏴 횟수당 {atk=30%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'decoyVortexDoll',tree:'titan',name:'인형 소용돌이',tier:'prismatic',requires:'decoy',exclusive:true,vals:{everyMs:1500,pull:320,power:.75,radius:220,stunMs:1000,breakRadiusScale:1.5,breakPower:1.5,cooldownCut:.1},description:'인형이 1.5초마다 주변 일반 적을 끌어당기고, 주변 모든 적에게 {atk=75%} 피해를 주며 1초 동안 기절시킵니다. {text=인형이 부서지면 범위가 1.5배 넓은 충격파}가 터져 {atk=150%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'decoyEchoPuppet',tree:'storm',name:'꼭두각시 모방',tier:'prismatic',requires:'decoy',exclusive:true,vals:{power:.55,len:380,width:48,range:480,icdMs:1000,maxHitsPerEnemy:2,hpBonus:.4,cooldownCut:.1},description:'인형의 최대 체력이 +40% 늘어납니다. {text=인형이 서 있는 동안 내가 스킬을 쓰면} 각 인형이 가장 가까운 적 방향으로 검기를 날려 {atk=55%} 피해를 줍니다(1초마다, 적별 최대 2회 적중).\n{cd=-10%}'},
  {id:'bloodFuelCrimsonBlades',tree:'storm',name:'선혈 검진',tier:'prismatic',requires:'bloodFuel',exclusive:true,vals:{extraBlades:2,power:.6,slow:.7,slowMs:2000,extraMs:1500,cooldownCut:.1},description:'\'피의 연료\'의 지속시간이 1.5초 늘어납니다. 피의 연료가 켜진 동안 {text=피의 검 2자루가 내 주위를 함께 돌며} 각각 {atk=60%} 피해를 주고, 맞은 적을 2초 동안 {slow=30%} 느리게 합니다.\n{cd=-10%}'},
  {id:'bloodFuelEmergencyTransfusion',tree:'resolve',name:'긴급 수혈',tier:'prismatic',requires:'bloodFuel',exclusive:true,vals:{hpThreshold:.35,autoDurationMs:4000,autoIcdMs:25000,skillCdRate:1.35,cooldownCut:.1},description:'피해를 받아 체력이 {text=35% 이하로 떨어지면} 재사용 대기시간과 별개로 \'피의 연료\'가 4초 동안 자동 발동합니다(25초마다). 피의 연료가 켜진 동안 모든 스킬의 재사용 대기시간 회복 속도가 1.35배가 됩니다.\n{cd=-10%}'},
  {id:'bloodFuelBloodBoil',tree:'lance',name:'끓어오르는 피',tier:'prismatic',requires:'bloodFuel',exclusive:true,vals:{markMs:4000,maxMarks:15,power:1.5,radius:150,stunMs:800,cooldownCut:.1},description:'\'피의 연료\'가 켜진 동안 직접 피해를 준 적에게 4초 동안 혈액 표식을 남깁니다(최대 15명). {text=피의 연료가 끝나거나 표식이 남은 적이 죽으면} 표식이 터져 주변에 {atk=150%} 피해를 주고 0.8초 동안 기절시킵니다(폭발로는 연쇄되지 않음).\n{cd=-10%}'},
  {id:'veilOrbitBlades',tree:'storm',name:'호위 검막',tier:'prismatic',requires:'bladeVeil',exclusive:true,vals:{extraBlades:3,power:.55,extraMs:1500,cooldownCut:.1},description:'\'검막\'의 지속시간이 1.5초 늘어납니다. 검막이 유지되는 동안 {text=작은 검 3자루가 내 주위를 함께 돌며} 각각 {atk=55%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'veilAutoAegis',tree:'resolve',name:'자동 검막',tier:'prismatic',requires:'bladeVeil',exclusive:true,vals:{hpThreshold:.4,autoDurationMs:3000,autoIcdMs:20000,skillCdRate:1.4,cooldownCut:.1},description:'피해를 받아 체력이 {text=40% 이하로 떨어지면} 재사용 대기시간과 별개로 \'검막\'이 3초 동안 자동 발동합니다(20초마다). 검막이 유지되는 동안 모든 스킬의 재사용 대기시간 회복 속도가 1.4배가 됩니다.\n{cd=-10%}'},
  {id:'veilBladeBarrage',tree:'lance',name:'사방 검막 사출',tier:'prismatic',requires:'bladeVeil',exclusive:true,vals:{everyMs:600,count:2,spreadDeg:18,power:.85,len:380,width:44,vuln:.2,vulnMs:3000,cooldownCut:.1},description:'\'검막\'이 유지되는 동안 {text=0.6초마다 가장 가까운 적 방향으로 검기 2갈래를 날려} 각각 {atk=85%} 피해를 줍니다. 검기에 맞은 적은 3초 동안 받는 피해가 {def=20%} 늘어납니다.\n{cd=-10%}'},
  {id:'veilCounterDischarge',tree:'titan',name:'축적 방출',tier:'prismatic',requires:'bladeVeil',exclusive:true,vals:{maxStacks:12,powerPerStack:.3,radius:260,stunMs:1000,cooldownCut:.1},description:'\'검막\'이 유지되는 동안 검으로 적을 맞히거나 보호막으로 공격을 막을 때마다 검기를 모읍니다(최대 12회). {text=검막이 끝날 때 모은 검기가 사방으로 터져} 주변 적에게 횟수당 {atk=30%} 피해를 주고 1초 동안 기절시킵니다.\n{cd=-10%}'},
  {id:'sawMillCore',tree:'storm',name:'무한 회전톱',tier:'transcendent',requires:'sawThrow',exclusive:true,vals:{durationMs:4000,everyMs:250,power:.65,sizeScale:1.6,hitsPerVolley:5,miniCount:2,miniPower:.6,maxMiniPerCast:10,miniSpeed:760,miniRange:420},description:'\'톱날 투척\'의 {text=크기가 1.6배 커지고 4초 동안 머무는 거대 톱날}로 바뀌어 0.25초마다 {atk=65%} 피해를 주고 적 투사체를 지웁니다. {text=적을 5번 타격할 때마다} 가장 가까운 적에게 작은 톱날 2개를 날려 각각 {atk=60%} 피해를 줍니다(시전당 최대 10개).'},
  {id:'decoyMarchingGolem',tree:'titan',name:'거대 인형 골렘',tier:'transcendent',requires:'decoy',exclusive:true,vals:{hpScale:2,sizeScale:1.6,moveSpeed:240,everyMs:1000,power:1.4,radius:200,stunMs:800,ownerDamage:.25},description:'\'인형 소환\'이 {text=최대 체력 2배의 거대 인형 골렘}으로 바뀝니다. 골렘은 가장 가까운 적을 쫓아가며 1초마다 땅을 내려쳐 {atk=140%} 피해를 주고 0.8초 동안 기절시킵니다. 골렘이 살아 있는 동안 내가 주는 피해가 {damage=25%} 늘어납니다.'},
  {id:'decoyMatryoshka',tree:'resolve',name:'마트료시카 인형',tier:'transcendent',requires:'decoy',exclusive:true,vals:{splitCount:2,maxStages:2,maxActive:7,hpRatio:.6,breakPower:1.3,radius:170,refundMs:1500,maxRefundMs:9000},description:'인형이 부서지면 주변에 {atk=130%} 폭발 피해를 주고 {text=작은 인형 2개로 갈라집니다}(최대 2단계, 동시 최대 7개). 갈라진 인형은 이전 단계 체력의 60%를 가지며, 인형이 부서질 때마다 \'인형 소환\'의 남은 재사용 대기시간이 {cd=1.5초} 줄어듭니다(시전당 최대 9초).'},
  {id:'bloodFuelCrimsonLord',tree:'resolve',name:'선혈의 화신',tier:'transcendent',requires:'bloodFuel',exclusive:true,vals:{damageCut:.25,invulnMs:1500,storeShare:.2,capAtk:5,radius:280,endHealPct:.15},description:'\'피의 연료\'가 켜진 동안 피해를 {guard=25%} 방어하며, {text=죽을 피해를 받으면 1회 막고 1.5초 동안 무적이 됩니다}(시전당 1회). 피의 연료 중 준 피해의 20%를 모았다가 끝날 때 주변 적에게 한꺼번에 주고(최대 {atk=500%}), 적중 시 {hp=15%}를 회복합니다.'},
  {id:'bloodFuelPerpetualEngine',tree:'storm',name:'심장 과급기',tier:'transcendent',requires:'bloodFuel',exclusive:true,vals:{passiveDamage:.15,passiveLifesteal:.04,lengthScale:1.35,spinScale:1.35,everyMs:1000,lanceCount:3,lancePower:.85,lanceRange:440,lanceWidth:38},description:'\'피의 연료\'가 꺼진 동안에도 직접 주는 피해가 {damage=15%} 늘어나고 준 피해의 4%만큼 체력을 회복합니다. 피의 연료를 쓰면 지속시간 동안 검이 {len=1.35배} 길어지고 {spin=1.35배} 빨리 돌며, {text=매초 가까운 적 방향으로 피의 창 3개를 쏴} 각각 {atk=85%} 피해를 줍니다.'},
  {id:'veilCitadelStorm',tree:'resolve',name:'절대 검막의 폭풍',tier:'transcendent',requires:'bladeVeil',exclusive:true,vals:{shieldScale:2,lengthScale:1.4,spinScale:1.5,reflectPower:1.2,reflectSpeed:1.3,flightMs:1800,passiveEveryMs:5000,passiveShield:.08,passiveShieldMs:2000},description:'\'검막\'이 두르는 보호막이 {text=2배로 늘어나고}, 검막이 유지되는 동안 검이 {len=1.4배} 길어지며 {spin=1.5배} 빨리 돕니다. 검막에 닿은 {text=적 투사체를 되돌려 보내} {atk=120%} 피해를 주며, 검막이 꺼진 동안에도 5초마다 2초 동안 {shield=8%}를 얻습니다.'},
  {id:'dashCancel',tree:'lance',name:'돌진 여세',tier:'silver',requires:'blink',exclusive:true,vals:{damage:.3,durationMs:3000,cooldownCut:.05},description:'\'돌진 베기\'가 {text=끝난 뒤 3초 동안 주는 피해가} {damage=30%} 늘어납니다. 돌진 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'dashGuard',tree:'resolve',name:'돌진 보호막',tier:'silver',requires:'blink',exclusive:true,vals:{shield:.06,shieldMs:2000,cooldownCut:.05},description:'\'돌진 베기\'가 {text=끝나면 2초 동안} {shield=6%}를 얻습니다. 돌진 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'dashMark',tree:'lance',name:'표적 돌파',tier:'gold',requires:'blink',exclusive:true,vals:{durationMs:3000,power:.8,cooldownCut:.075},description:'\'돌진 베기\'로 {text=맞힌 적에게 3초간 표식을 남깁니다}. 그 적을 {text=검으로 다시 맞히면} {atk=80%} 피해를 더 줍니다.\n{cd=-7.5%}'},
  {id:'dashRefund',tree:'lance',name:'돌진 회수',tier:'gold',requires:'blink',exclusive:true,vals:{perHit:.08,max:.5,cooldownCut:.075},description:'\'돌진 베기\'로 {text=맞힌 적마다 남은 대기시간이 8% 줄어듭니다}(최대 50%).\n{cd=-7.5%}'},
  {id:'curveDash',tree:'lance',name:'곡선 돌진',tier:'silver',requires:'dash',exclusive:true,vals:{maxDeg:45,turnRate:4,cooldownCut:.05},description:'\'돌진 베기\' 중 이동 방향을 바꾸면 처음 방향에서 {text=최대 45도까지 방향을 꺾을 수 있습니다}.\n{cd=-5%}'},
  {id:'homingBoomerang',tree:'storm',name:'추적 부메랑',tier:'silver',requires:'boomerang',exclusive:true,vals:{speedCut:.2,cooldownCut:.05},description:'\'부메랑\'의 {text=비행 시간이 20% 감소합니다}. 부메랑의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'sawPickup',tree:'storm',name:'톱날 탑승',tier:'gold',requires:'sawThrow',exclusive:true,vals:{damage:.25,pickupRadius:55,cooldownCut:.075},description:'멈춰 있는 톱날에 {text=닿으면 집어 들어 이동 방향으로 다시 던집니다}(톱날마다 1회). 다시 던진 톱날의 피해가 {damage=25%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'leapSlam',tree:'titan',name:'내려찍기 도약',tier:'silver',requires:'slam',exclusive:true,vals:{dist:140,ms:200,cooldownCut:.05},description:'\'내려찍기\'를 쓰면 이동 방향으로 짧게 도약한 뒤 내려찍습니다. 내려찍기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'markChainLeap',tree:'lance',name:'표식 연속 도약',tier:'gold',requires:'markShot',exclusive:true,vals:{windowMs:1000,icdMs:5000},description:'\'표식\'으로 돌진한 뒤 {text=1초 안에 적을 처치하면 표식의 대기시간이 초기화됩니다}(5초마다).'},
  {id:'smiteStep',tree:'storm',name:'벼락 스텝',tier:'silver',needsAugment:'smite',vals:{dist:140,ms:150},description:'\'벼락\'으로 적을 처치하면 즉시 이동 방향으로 짧게 돌진합니다(시전마다 1회).'},
  {id:'smiteStun',tree:'storm',name:'감전 벼락',tier:'silver',needsAugment:'smite',vals:{stunMs:1000,bossMs:400},description:'\'벼락\'과 갈래 벼락이 {text=맞은 적을 1초간 기절시킵니다}(보스 등 강한 적은 0.4초).'},
  {id:'passiveReverse',tree:'storm',name:'자동 역회전',tier:'gold',requires:'reverse',exclusive:true,vals:{intervalMs:6000,radius:180,cooldownCut:.075},description:'6초마다 주변에 적이 있으면 재사용 대기시간과 별개로 {text=\'역회전 베기\'}를 시전합니다. 역회전 베기의 재사용 대기시간이 {cd=7.5%} 감소합니다.'},
  {id:'boomerangHover',tree:'storm',name:'부메랑 공중 정지',tier:'gold',requires:'boomerang',exclusive:true,vals:{durationMs:1000,everyMs:200,power:.25,radius:80,cooldownCut:.075},description:'\'부메랑\'이 {text=최대 거리에 닿는 지점에 1초 동안 소용돌이가 남아} 0.2초마다 {atk=25%} 피해를 줍니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'bladeVortex',shape:'circle',at:'point',off:320,r:80,delay:450,every:200,ticks:5,last:1000,power:.25,tag:'hover'})]}},
  {id:'dashPathEcho',tree:'lance',name:'돌진 베기 잔상',tier:'gold',requires:'dash',exclusive:true,vals:{delayMs:1000,power:.65,width:80,cooldownCut:.075},description:'\'돌진 베기\'가 {text=끝나고 1초 뒤 같은 경로를 잔상이 한 번 더 베어} {atk=65%} 피해를 줍니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'dashPathEcho',shape:'line',at:'origin',len:320,w:80,delay:1260,power:.65,tag:'dashEcho'})]}},
  {id:'parryWhiffWave',tree:'resolve',name:'받아치기 충격파',tier:'silver',requires:'parryStance',exclusive:true,vals:{power:.8,radius:200,perBlock:.2,maxBonus:1,cooldownCut:.05},description:'\'받아치기\'가 끝나면 주변에 {atk=80%} 피해를 줍니다. 추가로 {text=막은 공격마다 충격파 피해가 20% 늘어납니다}(최대 +100%).\n{cd=-5%}'},
  {id:'blinkReturn',tree:'lance',name:'돌격 2타',tier:'silver',requires:'blink',exclusive:true,vals:{windowMs:2000,cooldownCut:-.25},description:'\'돌격\' 도착 후 2초 안에 돌격을 다시 쓰면 원래 자리로 돌아옵니다. 돌격의 재사용 대기시간이 {cd=+25%} 늘어납니다.'},
  {id:'reverseRewind',tree:'storm',name:'되감기',tier:'gold',requires:'reverse',exclusive:true,vals:{rewindMs:1000,power:.6,width:70,cooldownCut:.075},description:'\'역회전 베기\'를 쓰면 1초 전에 있던 자리로 돌아가며 경로의 적에게 {atk=60%} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'headwindReflect',tree:'storm',name:'역풍 반사',tier:'silver',requires:'reverse',exclusive:true,vals:{power:.75,speed:1.3,flightMs:1800,cooldownCut:.05},description:'\'역회전 베기\'가 {text=도는 동안 검에 닿은 적 투사체를 되돌려 보내} {atk=75%} 피해를 줍니다.\n{cd=-5%}'},
  {id:'vortexEye',tree:'storm',name:'소용돌이 눈',tier:'gold',requires:'reverse',exclusive:true,vals:{pull:280,damage:.35,windowMs:2000,cooldownCut:.075},description:'\'역회전 베기\'가 적을 밀쳐내는 대신 내 쪽으로 끌어당깁니다. 끌려온 적이 2초 안에 맞는 다음 검 공격의 피해가 {sword=+35%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'breakFlow',tree:'resolve',name:'흐름 끊기',tier:'silver',requires:'reverse',exclusive:true,vals:{cooldownCut:.05},description:'\'역회전 베기\'에 맞은 적은 {text=보스를 포함해 준비 중이던 공격이 취소됩니다}. 역회전 베기의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'reverseHarvest',tree:'resolve',name:'역회전 수확',tier:'prismatic',requires:'reverse',exclusive:true,vals:{shield:.015,max:.12,shieldMs:5000,cooldownCut:.1},description:'\'역회전 베기\'로 {text=맞힌 적 하나마다} {shield=1.5%}를 5초 동안 얻습니다(시전당 최대 12%).\n{cd=-10%}'},
  {id:'reverseEcho',tree:'storm',name:'메아리 회전',tier:'prismatic',requires:'reverse',needsAugment:'xQ01',exclusive:true,vals:{delayMs:1000,turns:4,spinMs:150,power:.5,cooldownCut:.1},description:'\'역회전 베기\'가 {text=끝난 1초 뒤 같은 자리에서 잔상이 네 바퀴를 빠르게 돌며} 한 바퀴마다 0.5배 위력으로 벱니다. 잔상에도 역회전 베기 증강이 적용됩니다.\n{cd=-10%}'},
  {id:'reverseCrit',tree:'storm',name:'역회전 일격',tier:'prismatic',requires:'reverse',exclusive:true,vals:{critDamage:.25,cooldownCut:.1},description:'\'역회전 베기\'가 {text=확정} {crit}로 들어가며, 이때 치명타 피해가 {critDmg=25%} 늘어납니다. 역회전 베기의 재사용 대기시간이 {cd=10%} 감소합니다.'},
  {id:'dizzyVortex',tree:'storm',name:'어지러운 소용돌이',tier:'prismatic',requires:'reverse',exclusive:true,vals:{durationMs:2000,damage:.25,cooldownCut:.1},description:'\'역회전 베기\'에 맞은 적은 {text=2초 동안 혼란에 빠지며}, 그동안 받는 피해가 {def=25%} 늘어납니다.\n{cd=-10%}'},
  {id:'tipWeight',tree:'titan',name:'칼끝 무게',tier:'gold',requires:'giant',exclusive:true,vals:{damage:.5,cooldownCut:.075},description:'\'거대 검\'을 켠 동안 {text=검 바깥쪽 절반으로 맞힌 적에게 주는} 검 피해가 {sword=50%} 늘어나고, 안쪽 절반으로 맞힌 적은 밀려나지 않습니다.\n{cd=-7.5%}'},
  {id:'heavySteps',tree:'resolve',name:'육중한 발걸음',tier:'silver',requires:'giant',exclusive:true,vals:{movement:.8,damageCut:.1,cooldownCut:.05},description:'\'거대 검\'을 켠 동안 {speed=0.8배}로 줄어드는 대신 {text=밀려나지 않고} 피해를 {guard=10%} 방어합니다.\n{cd=-5%}'},
  {id:'earthPlant',tree:'titan',name:'대지 꽂기',tier:'gold',requires:'giant',exclusive:true,vals:{power:1.25,stunMs:1000,cooldownCut:.075},description:'\'거대 검\'이 {text=끝날 때 검을 바닥에 꽂아 주변 적에게} {atk=125%} 피해를 주고 1초 동안 기절시킵니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'earthPlant',shape:'circle',at:'self',r:230,delay:3000,power:1.25,status:{stun:1000},tag:'earthPlant'})]}},
  {id:'giantSlayerBlade',tree:'titan',name:'거인 살해자',tier:'gold',requires:'giant',exclusive:true,vals:{extendMs:300,maxExtendMs:2000,damage:.25,cooldownCut:.075},description:'\'거대 검\' 중 {text=정예·보스}에게 주는 피해가 {damage=25%} 늘고, 맞힐 때마다 0.3초 오래갑니다({text=시전당 최대 2초}).\n{cd=-7.5%}'},
  {id:'mountainSplitter',tree:'titan',name:'산을 쪼개는 자',tier:'transcendent',requires:'giant',exclusive:true,vals:{lengthScale:2.5,damageScale:2,delayMs:1500,echoPower:1,spinScale:.6,width:70,segmentMs:220},description:'\'거대 검\'이 {len=2.5배} 길어지고 {sword=2배} 피해를 주지만 회전 속도가 {spin=0.6배}로 줄어듭니다. {text=검이 지나간 자리가 1.5초 뒤 갈라져} {atk=100%} 피해를 줍니다.'},
  {id:'spinInertia',tree:'storm',name:'관성',tier:'silver',requires:'accel',exclusive:true,vals:{decayMs:3000,cooldownCut:.05},description:'\'회전 가속\'이 끝난 뒤 {spin}가 {text=바로 돌아오지 않고 3초에 걸쳐 서서히 줄어듭니다}.\n{cd=-5%}'},
  {id:'windbreakSpin',tree:'resolve',name:'바람막이',tier:'silver',requires:'accel',exclusive:true,vals:{cooldownCut:.05},description:'\'회전 가속\' 동안 {text=검에 닿은 적 투사체가 사라집니다}. 회전 가속의 재사용 대기시간이 {cd=5%} 감소합니다.'},
  {id:'sprintSpin',tree:'storm',name:'질주 회전',tier:'gold',requires:'accel',exclusive:true,vals:{movement:.15,damage:.5,cooldownCut:.075},description:'\'회전 가속\' 동안 {speed=1.15배} 빨라지고, {text=이동 방향 앞쪽 반원에 있는 검의 피해가} {sword=50%} 늘어납니다.\n{cd=-7.5%}'},
  {id:'centrifugalThrow',tree:'storm',name:'원심 투척',tier:'gold',requires:'accel',exclusive:true,vals:{count:4,power:.6,len:400,width:56,cooldownCut:.075},description:'\'회전 가속\'이 끝날 때 {text=바깥쪽으로 검기 4개가 흩어져} 각각 {atk=60%} 피해를 줍니다(적당 1회 적중).\n{cd=-7.5%}',preview:{fx:[0,1,2,3].map(function(i){return hit({look:'sabreThrow',shape:'line',at:'self',len:400,w:56,angle:i*Math.PI/2,delay:3000,power:.6,tag:'centrifugal'});})}},
  {id:'emergencyBrake',tree:'storm',name:'급제동',tier:'prismatic',requires:'accel',exclusive:true,vals:{powerPerSec:1,radius:240,cooldownCut:.1},description:'\'회전 가속\' 중에 피해를 받으면 가속이 즉시 끝나며 주변에 충격파가 터져 남은 지속시간 1초당 {atk=100%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'accelOverload',tree:'storm',name:'가속 과부하',tier:'prismatic',requires:'accel',exclusive:true,vals:{perHit:.15,max:3,radius:260,cooldownCut:.1},description:'\'회전 가속\'이 끝나면 주변에 충격파가 터집니다. 가속 중 {text=검이 적을 맞힌 횟수마다} {atk=15%}씩 피해가 쌓입니다(최대 {atk=300%}).\n{cd=-10%}'},
  {id:'gearTeeth',tree:'storm',name:'톱니 바퀴',tier:'silver',requires:'accel',exclusive:true,vals:{windowMs:700,damage:.075,maxStacks:3,cooldownCut:.05},description:'\'회전 가속\' 중 {text=같은 적을 0.7초 안에 다시 맞힐 때마다} 그 적이 받는 검 피해가 {sword=7.5%} 늘어납니다(최대 3회, 가속 종료까지).\n{cd=-5%}'},
  {id:'accelLink',tree:'storm',name:'가속 연동',tier:'gold',requires:'accel',exclusive:true,vals:{rate:1.25},description:'\'회전 가속\' 동안 {text=다른 모든 스킬의} {cd} 회복 속도가 1.25배가 됩니다.'},
  {id:'mainspring',tree:'storm',name:'태엽 감기',tier:'prismatic',requires:'accel',exclusive:true,vals:{turnsPerStack:1,spin:.2,cooldownCut:.1},description:'\'회전 가속\'이 꺼진 동안 {text=검이 한 바퀴 돌 때마다 태엽이 감깁니다}. 회전 가속을 쓰면 감긴 태엽이 풀리며 {text=태엽당 검 회전이} {spin=20%} 더 빨라집니다.\n{cd=-10%}'},
  {id:'whirlwindSaw',tree:'storm',name:'폭풍 톱날',tier:'transcendent',requires:'accel',exclusive:true,vals:{spinScale:3,durationMs:4000,rehitMs:100,power:.15,movement:.7},description:'\'회전 가속\' 중 {text=4초간} 검이 {spin=3배} {text=빨리 돌며} 닿은 적에게 0.1초마다 {atk=15%} 피해를 줍니다. {speed=0.7배}로 줄어듭니다.'},
  {id:'stakePin',tree:'lance',name:'말뚝 박기',tier:'gold',requires:'thrust',exclusive:true,vals:{pinMs:2500,damage:1.5,cooldownCut:.075},description:'\'찌르기\'에 맞은 적은 2.5초 동안 {text=그 자리에 박혀 기절합니다}. {text=박힌 적을 검으로 베면} {sword=1.5배} 피해를 줍니다.\n{cd=-7.5%}'},
  {id:'pierceLance',tree:'lance',name:'관통창',tier:'gold',requires:'thrust',exclusive:true,vals:{perEnemy:.05,max:.25,cooldownCut:.075},description:'\'찌르기\'가 적을 밀쳐내지 않고, {text=먼저 맞힌 적 하나당 뒤쪽 적에게 주는 피해가} {damage=5%} 늘어납니다(최대 25%).\n{cd=-7.5%}'},
  {id:'rethrust',tree:'lance',name:'이기어검',tier:'transcendent',requires:'thrust',exclusive:true,vals:{maxExtra:4,delayMs:250,power:1.5,width:44,cooldownCut:.2},description:'\'찌르기\'가 적에게 적중하면 {text=그 적에서 가장 가까운 다른 적에게 사거리 제한 없이} {damage=1.5배} 유도 찌르기가 연쇄 발동합니다(최대 4회).\n{cd=-20%}',preview:{fx:[hit({look:'thrust',shape:'line',at:'self',len:255,w:44,delay:250,power:2.25,tag:'rethrust'}),hit({look:'thrust',shape:'line',at:'self',len:255,w:44,delay:500,power:2.25,tag:'rethrust'})]}},
  {id:'thousandSpears',tree:'lance',name:'천 개의 창',tier:'transcendent',requires:'thrust',exclusive:true,vals:{count:18,spreadDeg:7,widthScale:0.33,rangeScale:1.6,damageScale:2},description:'\'찌르기\'가 {text=1/3 크기의 18갈래로 나가 사거리가 1.6배로 늘고} {damage=2배} 피해를 주며 기절시킵니다.',preview:{fx:[-4,-3,-2,-1,1,2,3,4].map(function(k){return hit({look:'thrust',shape:'line',at:'self',len:255,w:15,angle:k*7*R,power:3,tag:'spear'});})}},
  {id:'windPath',tree:'storm',name:'바람길',tier:'prismatic',requires:'blink',exclusive:true,vals:{durationMs:2500,everyMs:250,power:.25,length:500,spread:90,push:1050,cooldownCut:.1},description:'\'돌진 베기\'를 쓰면 {text=출발 지점에 2.5초 동안 넓은 강풍}을 일으켜, 0.25초마다 범위 안의 적에게 {atk=25%} 피해를 주고 {text=강하게 밀쳐냅니다}.\n{cd=-10%}',preview:{fx:[hit({look:'windPath',shape:'cone',at:'origin',len:500,spread:90*R,delay:0,every:250,ticks:10,last:2500,power:.25,push:1050,tag:'windPath'})]}},
  {id:'flashSlash',tree:'lance',name:'섬광 일섬',tier:'prismatic',requires:'blink',exclusive:true,vals:{distScale:2,delayMs:500,power:2.5},description:'\'돌진 베기\'의 {text=거리가 2배가 됩니다}. 돌진에 맞은 적은 {text=0.5초 뒤} {atk=250%} 일섬 피해를 한 번 더 받습니다.',preview:{fx:[hit({look:'iaido',shape:'line',at:'origin',len:640,w:80,delay:760,power:2.5,tag:'flashSlash'})]}},
  {id:'cycloneTail',tree:'storm',name:'회오리 꼬리',tier:'gold',requires:'reverse',needsAugment:'cyclone',exclusive:true,vals:{durationMs:1500,everyMs:300,power:0.2,pull:110,cooldownCut:0.075},description:'\'회오리 베기\'의 회전이 끝나면 검 끝이 그린 {range}에 1.5초 동안 회오리가 남아 0.3초마다 {atk=20%} 피해를 주고 적을 안쪽으로 끌어당깁니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'cycloneTail',shape:'circle',at:'self',r:330,delay:300,every:300,ticks:5,last:1500,power:.2,pull:110,tag:'gale'})]}},
  {id:'piercingExecute',tree:'lance',name:'꿰뚫는 처형',tier:'gold',requires:'thrust',needsAugment:'execute',exclusive:true,vals:{power:0.9,maxChains:2,len:240,width:48,cooldownCut:0.075},description:'\'찌르기\'로 {text=적을 처치하면 그 적을 지나 같은 방향으로 한 번 더 뻗어} {atk=90%} 피해를 줍니다(시전당 최대 2회).\n{cd=-7.5%}',preview:{fx:[hit({look:'piercingExecute',shape:'line',at:'self',len:240,w:48,delay:400,power:.9,tag:'pierce'})]}},
  {id:'followingAftershock',tree:'titan',name:'따라오는 여진',tier:'gold',requires:'slam',needsAugment:'aftershock',exclusive:true,vals:{power:0.9,cooldownCut:0.075},description:'\'여진\'이 내려찍은 자리 대신 {text=터지는 순간 내가 있는 자리에서 일어나며} {atk=90%} 피해를 줍니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'followingAftershock',shape:'circle',at:'self',r:170,delay:600,power:.9,push:600})]}},
  {id:'returningFlames',tree:'storm',name:'되돌아오는 불꽃',tier:'gold',requires:'thrust',needsAugment:'phoenix',exclusive:true,vals:{power:0.5,delayMs:450,cooldownCut:0.075},description:'\'불사조 검무\'의 불꽃 검풍이 돌아오며 {atk=50%} 피해를 주고, 맞은 적의 {text=남은 화상 피해를 한꺼번에 터뜨립니다}.\n{cd=-7.5%}',preview:{fx:[-1,0,1].map(function(k){return hit({look:'phoenix',shape:'line',at:'self',len:360,w:60,angle:k*20*R,delay:450,power:.5,tag:'phoenix'});})}},
  {id:'sheathStillness',tree:'resolve',name:'칼집 속 정적',tier:'gold',requires:'iaido',needsAugment:'horizon',exclusive:true,vals:{damageCut:0.25,damageScale:1.15,cooldownCut:0.075},description:'\'발도\'를 준비하는 동안 피해를 {guard=25%} 방어합니다. {text=준비 중 공격을 받으면 즉시 1.15배 피해로 발도합니다}.\n{cd=-7.5%}'},
  {id:'pullStitches',tree:'lance',name:'실 당기기',tier:'silver',requires:'thrust',needsAugment:'xQ02',exclusive:true,vals:{cooldownMs:2000,cooldownCut:0.05},description:'출혈 중인 적을 \'찌르기\'로 다시 맞히면 {text=남은 출혈 피해를 한꺼번에 주고 출혈을 새로 겁니다}(적마다 2초에 한 번).\n{cd=-5%}'},
  {id:'beatContinue',tree:'resolve',name:'박자 이어가기',tier:'prismatic',requires:'parryStance',needsAugment:'xW02',exclusive:true,vals:{extendMs:500,maxProcs:2,cooldownCut:0.1},description:'\'완벽한 박자\'의 {text=반격이 적을 맞히면} \'받아치기\' 지속시간과 반격 구간이 0.5초 늘어납니다(시전당 최대 2회).\n{cd=-10%}'},
  {id:'endlessRush',tree:'lance',name:'끝없는 돌입',tier:'transcendent',requires:'blink',needsAugment:'chainRush',exclusive:true,vals:{damage:0.2,maxChains:4},description:'\'연쇄 돌입\'으로 {text=최대 4번까지 이어서 돌진할 수 있고}, 이어 돌진할 때마다 돌진 피해가 {damage=20%}씩 늘어납니다.'},
  {id:'tempestEye',tree:'storm',name:'태풍의 눈',tier:'prismatic',requires:'accel',needsAugment:'tempest',exclusive:true,vals:{power:1.5,collidePower:0.5,radius:300,push:1200,cooldownCut:0.1},description:'\'태풍\'이 끝나면 주변 적을 {atk=150%} 피해와 함께 {text=날려 보냅니다}. {text=날아간 적과 부딪힌 다른 적은} {atk=50%} 피해를 받습니다.\n{cd=-10%}',preview:{fx:[hit({look:'tempestEye',shape:'circle',at:'self',r:300,delay:300,power:1.5,push:1200})]}},
  {id:'sawChainBurst',tree:'storm',name:'톱니 연쇄',tier:'prismatic',requires:'sawThrow',needsAugment:'xQ10',exclusive:true,vals:{count:3,durationMs:600,everyMs:200,power:0.25,radius:52,dist:120,cooldownCut:0.1},description:'\'이빨의 왕\'의 톱날이 폭발하면 {text=작은 톱날 3개가 사방으로 튀어} 0.6초 동안 머물며 0.2초마다 {atk=25%} 피해를 줍니다.\n{cd=-10%}'},
  {id:'refluxCyclone',tree:'storm',name:'역류 회오리',tier:'gold',requires:'reverse',needsAll:['cyclone','reverse'],exclusive:true,vals:{cooldownCut:0.075},description:'\'회오리 베기\'의 {len}가 늘어나 있는 동안의 검 적중은 역류의 횟수를 소모하지 않습니다.\n{cd=-7.5%}'},
  {id:'quakeGiant',tree:'titan',name:'지진 거인',tier:'gold',requires:'giant',needsAll:['quake','duration'],exclusive:true,vals:{power:1.25,ringWidth:70,cooldownCut:0.075},description:'\'거대 검\'이 {text=끝날 때 검 끝이 그리는 원을 따라 지진이 일어나} {atk=125%} 피해를 줍니다.\n{cd=-7.5%}',preview:{fx:[hit({look:'quakeGiant',shape:'circle',at:'self',r:330,ring:70,delay:400,power:1.25})]}},
  {id:'twinEndBlink',tree:'lance',name:'양끝 돌격',tier:'prismatic',requires:'blink',needsAugment:'blinkStrike',exclusive:true,vals:{linePower:0.5,durationMs:1000,width:65,cooldownCut:0.1},description:'\'돌진 베기\'의 {text=출발점에도} \'착지 충격\'이 터집니다. {text=두 지점 사이에 1초간 검줄이 남아} {atk=50%} 피해를 줍니다.\n{cd=-10%}',preview:{fx:[hit({look:'swordLine',shape:'line',at:'self',len:300,w:65,delay:200,power:0.5})]}},
  {id:'houndDash',tree:'lance',name:'사냥개 돌진',tier:'transcendent',requires:'dash',needsAll:['chainRush','hookStep'],exclusive:true,vals:{maxExtra:3,power:0.9,range:420,stepMs:160,invulnTailMs:400,radius:110},description:'\'돌진 베기\'가 끝나면 가장 가까운 적에게 최대 3번 이어서 돌진하며 각각 {atk=90%} 피해를 줍니다. 마지막 돌진 뒤 무적 시간이 0.4초 늘어납니다.'},
  {id:'dashSquad',tree:'lance',name:'분신 돌격대',tier:'transcendent',requires:'blink',exclusive:true,offerConflicts:['highwayDash','blinkPinball'],vals:{clones:5,power:1,width:96,spreadDeg:100},description:'\'돌진 베기\'를 쓰면 {text=본체는 제자리에 남고 분신 5명이 전방 부채꼴로 돌진}해 각각 {atk=100%} 피해를 줍니다.',preview:{fx:[-2,-1,0,1,2].map(function(k){return hit({look:'dashSquad',shape:'line',at:'origin',angle:k*25*R,len:320,w:96,power:1,tag:'squad'});})}},
];
function C(n,name,tier,a,b,description,extra){const c={id:'combo'+n,code:'C-'+(n<10?'0':'')+n,tree:'skill',name:name,tier:tier,requiresAll:[byCode(a),byCode(b)],exclusive:true,description:description};if(extra)Object.keys(extra).forEach(function(k){c[k]=extra[k];});return c;}
function Cx(id,name,tier,ids,description,extra){const c={id:id,tree:'skill',name:name,tier:tier,requiresAll:ids,exclusive:true,description:description};if(extra)Object.keys(extra).forEach(function(k){c[k]=extra[k];});return c;}
const COMBOS = [
  {id:'comboThrustWall',tree:'skill',name:'성벽 창진',tier:'gold',requiresAll:['thrust','swordWall'],vals:{count:3,power:1.3,len:260,width:44,stunMs:1000},description:'\'검벽\'을 세우면 {text=벽 앞쪽으로 \'찌르기\' 3줄기가 함께 뻗어 나가} 각각 {atk=130%} 피해를 주고 1초 동안 기절시킵니다. 같은 적은 한 번만 맞습니다.'},
  {id:'comboReverseNeedle',tree:'skill',name:'역풍 바늘 회오리',tier:'gold',requiresAll:['reverse','needleRain'],vals:{count:6,power:.55,len:340,width:32},description:'\'역회전 베기\'를 쓰면 사방으로 {text=바늘 6개가 함께 뿜어져 나가} 각각 {atk=55%} 피해를 줍니다. 이 바늘은 \'바늘비\' 증강의 피해 보너스를 받습니다.'},
  {id:'comboReverseParry',tree:'skill',name:'반격 역회전',tier:'gold',requiresAll:['reverse','parryStance'],vals:{powerScale:.8},description:'\'받아치기\'가 발동하면 재사용 대기시간과 별개로 \'역회전 베기\'가 즉시 자동 발동합니다. 이 역회전 베기는 {damage=0.8배} 피해를 주며 역회전 베기 증강이 모두 적용됩니다.'},
  {id:'comboAccelTwin',tree:'skill',name:'쌍검 가속',tier:'gold',requiresAll:['accel','twinBlade'],vals:{twinDurationMs:3000,extendMs:2000,swordBonus:.25},description:'\'회전 가속\'을 쓰면 3초 동안 \'쌍검\'이 함께 켜집니다(이미 켜져 있으면 2초 연장). 두 스킬이 함께 켜진 동안 검 피해가 {sword=25%} 늘어납니다.'},
  {id:'comboGhostBlink',tree:'skill',name:'유령 돌격',tier:'gold',requiresAll:['ghost','blink'],vals:{blinkCdCut:.4,distance:.25,phaseMs:1500},description:'\'유체화\'하는 동안 \'돌진 베기\'의 재사용 대기시간이 {cd=40%} 감소하고 이동 거리가 25% 늘어납니다. 돌진 베기를 쓰면 1.5초 동안 적을 통과하며 몸 충돌 피해를 받지 않습니다.'},
  {id:'comboDecoyBlink',tree:'skill',name:'잔영 인형 돌격',tier:'gold',requiresAll:['decoy','blink'],vals:{power:1.1,radius:220,stunMs:800,blinkRefund:.5},description:'\'돌진 베기\'를 쓰면 {text=서 있는 모든 인형이 주변에 충격파를 일으켜} {atk=110%} 피해를 주고 0.8초 동안 기절시킵니다(시전당 적별 1회 적중). \'인형 소환\'을 쓰면 돌진 베기의 남은 재사용 대기시간이 {cd=50%} 감소합니다.'},
  {id:'comboBloodFuelBlink',tree:'skill',name:'선혈 돌격',tier:'gold',requiresAll:['bloodFuel','blink'],vals:{blinkDamage:.4,healPerHit:.03,maxHealPerCast:.09,fuelRefundMs:1500},description:'\'피의 연료\'가 켜진 동안 \'돌진 베기\'의 피해가 {damage=40%} 늘어나고, 돌진 베기로 적을 맞히면 적 1명당 {hp=3%}를 회복합니다(시전당 최대 9%). 돌진 베기를 쓰면 피의 연료의 남은 재사용 대기시간이 {cd=1.5초} 줄어듭니다.'},
  {id:'comboHealBlink',tree:'skill',name:'생명의 돌진',tier:'gold',requiresAll:['heal','blink'],vals:{blinkCdCut:.4,healPct:.04,healRefundMs:1500},description:'\'회복\'이 켜진 동안 \'돌진 베기\'의 재사용 대기시간이 {cd=40%} 감소합니다. 돌진 베기를 쓰면 즉시 {hp=4%}를 회복하고 \'회복\'의 남은 재사용 대기시간이 {cd=1.5초} 줄어듭니다.'},
  {id:'comboExhaustBlink',tree:'skill',name:'허점 돌파',tier:'gold',requiresAll:['exhaust','blink'],vals:{exhaustMs:3000,blinkBonus:.45,exhaustRefundMs:1500},description:'\'돌진 베기\'에 맞은 적은 3초 동안 \'탈진\'에 걸립니다. {text=탈진에 걸린 적에게 돌진 베기를 맞히면} 돌진 피해가 {damage=45%} 늘어나고, 탈진의 남은 재사용 대기시간이 {cd=1.5초} 줄어듭니다(시전당 1회).'},
  {id:'comboBladeVeilBlink',tree:'skill',name:'검막 돌격',tier:'gold',requiresAll:['bladeVeil','blink'],vals:{shield:.1,shieldMs:2500,blinkDamage:.35},description:'\'돌진 베기\'를 쓰면 2.5초 동안 {shield=10%}를 얻고, 그 보호막이 유지되는 동안 \'검막\'의 검 회전 속도 증가 효과가 함께 적용됩니다. 검막이 유지되는 동안 돌진 베기 피해가 {damage=35%} 늘어납니다.'},
  {id:'comboIaidoSaw',tree:'skill',name:'톱날 일섬',tier:'prismatic',requiresAll:['iaido','sawThrow'],vals:{ticks:7,durationMs:2100,sawPower:.5,slow:.3,iaidoBonus:.3},description:'\'발도\'를 쓰면 {text=베기 끝 지점에 톱날이 생겨} 2.1초 동안 총 7번 {atk=50%} 피해를 주고 {slow=70%} 느리게 합니다. {text=톱날에 느려진 적에게는} 발도 피해가 {damage=30%} 늘어납니다.'},
  {id:'comboGiantParry',tree:'skill',name:'거인의 철벽',tier:'prismatic',requiresAll:['giant','parryStance'],vals:{giantMs:3000,extendMs:2500,counterBonus:.5,radiusScale:1.35},description:'\'받아치기\'가 발동하면 3초 동안 \'거대 검\'이 함께 켜집니다(이미 켜져 있으면 2.5초 연장). 거대 검이 켜진 동안 받아치기의 반격 피해가 {damage=50%} 늘어나고 범위가 35% 넓어집니다.'},
  {id:'comboAccelCross',tree:'skill',name:'고속 십자참',tier:'prismatic',requiresAll:['accel','crossScar'],vals:{crossCdRate:1.5,hitsPerProc:8,powerScale:.65,icdMs:1200},description:'\'회전 가속\' 동안 \'십자참\'의 재사용 대기시간 회복 속도가 1.5배가 됩니다. 회전 가속 중 {text=검이 8번 적중할 때마다} 맞힌 적 위치에 {damage=0.65배} 위력의 십자참이 자동 발동합니다(1.2초마다).'},
  {id:'comboTwinCross',tree:'skill',name:'쌍검 검흔',tier:'prismatic',requiresAll:['twinBlade','crossScar'],vals:{powerScale:.8,bleedSwordBonus:.2,range:460},description:'\'쌍검\'을 쓰면 {text=가장 가까운 적에게} {damage=0.8배} 위력의 \'십자참\'이 함께 그어집니다. 쌍검을 켠 동안 {text=출혈 중인 적에게 주는 검 피해가} {sword=20%} 늘어납니다.'},
  {id:'comboSlamIgnite',tree:'skill',name:'화산 분출',tier:'prismatic',requiresAll:['slam','ignite'],vals:{burnPower:.45,burnMs:4000,blastPower:1.4,blastRadius:145,igniteRefundMs:1000,maxRefundMs:4000},description:'\'내려찍기\'에 맞은 적은 4초 동안 불타 매초 {atk=45%} 피해를 받습니다. {text=이미 불타고 있는 적에게} 내려찍기를 맞히면 용암이 폭발해 주변에 {atk=140%} 추가 피해를 주고, \'점화\'의 남은 재사용 대기시간이 {cd=1초} 줄어듭니다(시전당 최대 4초).'},
  C(2,'성벽 포대','gold','W08','R02','내 \'검 포탑\'이 {text=\'검벽\' 가까이 있으면 포탑의 검이} {len=25%} 길어집니다.',{vals:{length:.25,range:200}}),
  C(5,'표식 처형식','gold','D05','Q02','{text=표식으로 돌진하면 도착한 자리에서 앞쪽으로 찌르기가 저절로 나가} {atk=60%} 피해를 줍니다.',{vals:{power:.6,len:255,width:44}}),
  Cx('comboThrustDash','찌르기 돌진 연계','prismatic',['thrust','blink'],'\'돌진 베기\'가 {text=끝나는 지점에서 앞쪽으로 \'찌르기\'가 자동 발동해} {atk=85%} 피해를 주고 1초 동안 기절시킵니다.',{vals:{power:.85,len:255,width:44,stunMs:1000},preview:{fx:[hit({look:'thrust',shape:'line',at:'self',len:255,w:44,delay:300,power:.85,status:{stun:1000},tag:'comboThrust'})]}}),
  Cx('comboThrustBoomerang','부메랑 튕겨치기','silver',['thrust','boomerang'],'\'부메랑\'이 {text=돌아오면 던졌던 방향으로 \'찌르기\' 검기가 저절로 날아가} {atk=110%} 피해를 줍니다.',{vals:{power:1.1,len:380,width:65,windowMs:900},preview:{fx:[hit({look:'thrust',shape:'line',at:'self',len:380,w:65,power:1.1,tag:'comboBoomBlade'})]}}),
  Cx('comboTwinTurret','쌍검 포탑','gold',['twinBlade','turret'],'\'검 포탑\'이 {text=반대편에 추가 검 1자루를 더 들고 돕니다}. 추가된 검은 {atk=35%} 피해를 줍니다.',{vals:{power:.35}}),
  Cx('comboIgniteFuel','불씨 폭발','gold',['ignite','bloodFuel'],'\'점화\'가 켜진 동안 {text=\'피의 연료\'를 쓰면} 주변 적에게 {atk=100%} 피해를 주고 3초 동안 매초 {atk=30%} 화상 피해를 줍니다.',{vals:{radius:220,power:1,burn:.3,burnMs:3000},preview:{fx:[hit({look:'comboIgniteFuel',shape:'circle',at:'self',r:220,power:1,status:{burn:[.3,3000]},tag:'igniteFuel'})]}}),
  Cx('comboIaidoDash','질풍 발도','prismatic',['iaido','blink'],'\'돌진 베기\'를 쓰면 {text=돌진 경로 전체를 \'발도\'로 베어} {atk=120%} 피해를 주고 1.5초 동안 기절시킵니다.',{vals:{power:1.2,width:110,stunMs:1500},preview:{fx:[hit({look:'iaido',shape:'line',at:'self',len:320,w:110,power:1.2,status:{stun:1500},tag:'comboIaido'})]}}),
  Cx('comboSawWall','톱날 벽 반사','gold',['sawThrow','swordWall'],'톱날이 내 검벽에 닿으면 튕겨 나가며 크기가 1.5배 커지고 피해가 {damage=+25%} 늘어납니다(투척마다 1회).',{vals:{sizeScale:1.5,damage:.25}}),
  Cx('comboCrossNeedle','교차 바늘 사출','silver',['crossScar','needleRain'],'\'십자참\'의 {text=교차점에서 사방으로 바늘 4개가 뿜어져 나가} 각각 {atk=25%} 피해를 줍니다.',{vals:{count:4,power:.25,len:300,width:36},preview:{fx:[0,1,2,3].map(function(i){return hit({look:'needleRain',shape:'line',at:'nearestPoint',range:460,off:160,len:300,w:36,angle:i*Math.PI/2,power:.25,tag:'crossNeedle'});})}}),
  Cx('crossNeedleBurst','바늘 교차','prismatic',['crossScar','needleRain'],'\'십자참\' {text=교차점에서 작은 검 4개가 날아가} 각각 {atk=60%} 피해를 줍니다. \'바늘비\' 증강의 피해·길이 보너스도 받으며, 십자참의 재사용 대기시간이 {cd=10%} 감소합니다.',{vals:{count:4,power:.6,len:340,width:44,cooldownCut:.1}}),
  Cx('comboBlinkSlam','돌격 강하','gold',['blink','slam'],'\'돌진 베기\'가 {text=끝난 자리에서 \'내려찍기\'가 자동 발동합니다}. 이 \'내려찍기\'는 {atk=90%} 피해를 주며 내려찍기 증강이 모두 적용됩니다.',{vals:{power:.9},preview:{fx:[hit({look:'outline',shape:'circle',at:'point',off:200,r:230,delay:300,power:.9,push:1200,status:{slow:[.5,2000]},tag:'comboSlam'})]}}),
  Cx('comboDecoyTurret','인형 포탑 전환','gold',['decoy','turret'],'인형이 {text=부서지면 그 자리에 \'검 포탑\'이 4초 동안 세워져} 0.5초마다 주변 적에게 {atk=50%} 피해를 줍니다.',{vals:{durationMs:4000,everyMs:500,power:.5,radius:135}}),
  Cx('comboBoomerangSaw','칼날 회오리 연계','gold',['boomerang','sawThrow'],'날아가는 {text=\'부메랑\'이 톱날과 만나면 그 자리에 2초 동안 칼날 회오리가 생겨} 0.25초마다 {atk=30%} 피해를 줍니다(투척마다 1회).',{vals:{durationMs:2000,everyMs:250,power:.3,radius:130},preview:{fx:[hit({look:'bladeVortex',shape:'circle',at:'point',off:200,r:130,every:250,ticks:8,last:2000,power:.3,tag:'vortex'})]}}),
  Cx('comboIaidoSpin','원형 발도 연계','gold',['iaido','blink'],'\'돌진 베기\'가 {text=끝나면 그 자리에서 사방으로 \'발도\'가 나가} {atk=150%} 피해를 줍니다.',{vals:{power:1.5,radius:220},preview:{fx:[hit({look:'iaido',shape:'circle',at:'point',off:320,r:220,delay:260,power:1.5,tag:'iaidoSpin'})]}}),
];
function U(id,code,name,tier,tree,description,extra){const a={id:id,code:code,tree:tree,name:name,tier:tier,description:description};if(extra)Object.keys(extra).forEach(function(k){a[k]=extra[k];});return a;}
const COMMONS = [
  U('frostMail','U-G14','서리 갑주','gold','resolve','{text=14초마다 3초 동안} {shield=6%}를 얻고 주변 적이 {slow=35%} 느려집니다.',{vals:{intervalMs:14000,shield:.06,shieldMs:3000,zone:{shape:'circle',at:'self',follow:true,r:150,ticks:6,every:500,power:0,status:{slow:[.65,600]},tag:'frost',last:3000}}}),
  U('bloodSeal','U-G13','혈인','gold','resolve','8초마다 가까운 적 최대 3명에게 4초간 표식을 남깁니다. {text=표식이 있는 적을 검으로 베면} {atk=60%} 피해를 더 주고 {hp=2%}를 회복합니다.',{vals:{intervalMs:8000,range:400,targets:3,durationMs:4000,power:.6,heal:.02}}),
  U('sheath','U-S02','검집의 여유','silver','resolve','9초마다 {text=2초 동안 스킬을 사용하지 못하며}, 이후 7초 동안 {shield=10%}를 얻습니다.',{vals:{cycleMs:9000,lockMs:2000,shieldMs:7000,shield:.1}}),
  U('toughen','U-S04','아픈 만큼 단단하게','silver','resolve','피해를 받으면 2초 동안 피해를 {guard=30%} 방어합니다. {text=5초마다 발동할 수 있습니다}.',{vals:{taken:.7,durationMs:2000,intervalMs:5000}}),
  U('kindling','U-S05','마른 장작','silver','storm','{text=같은 적을 4번 베면} 그 적이 3초 동안 불타며 매초 {atk=10%} 피해를 받습니다(적마다 4초).',{vals:{hits:4,power:.1,cooldownMs:4000}}),
  U('frostlet','U-S06','작은 서리','silver','storm','{text=2초마다 다음 검 적중으로 적을} 0.8초 동안 {slow=20%} 느리게 합니다.',{vals:{intervalMs:2000,slow:.8,slowMs:800}}),
  U('glance','U-S08','빗겨 맞히기','silver','resolve','검의 안쪽(손잡이 쪽)으로 적을 맞히면 {shield=2%}를 2초 동안 얻습니다(4초에 한 번).',{vals:{shield:.02,shieldMs:2000,intervalMs:4000}}),
  U('tidy','U-S09','빠른 수습','silver','resolve','기본 {hp} 재생이 초당 최대 {hp=0.5%} 증가합니다.',{vals:{regen:.005}}),
  U('balance','U-S11','무게 중심','silver','titan','적을 {text=밀치거나 끌어당긴 뒤 다음 검 적중이} {atk=20%} 피해를 더 줍니다(2초에 한 번).',{vals:{power:.2,intervalMs:2000}}),
  U('smallWin','U-S12','작은 승리','silver','resolve','{text=적을 5명 처치할 때마다} 최대 {hp=+1%}가 영구히 늘어납니다.',{vals:{kills:5,hp:.01}}),
  U('heatLeft','U-G02','남겨진 열기','gold','lance','돌진·순간이동이 {text=끝난 자리에 0.5초 뒤} {atk=50%} 폭발을 일으킵니다(2초마다).',{vals:{radius:100,delayMs:500,power:.5,intervalMs:2000},needsMove:true}),
  U('scarCollector','U-G03','상처 수집가','silver','resolve','{text=불타거나 피 흘리는 적을 처치하면} {hp=1%}를 회복합니다(0.5초마다).',{vals:{heal:.01,intervalMs:500}}),
  U('fillGap','U-G05','빈틈 채우기','gold','resolve','{text=서로 다른 스킬을 2개 쓸 때마다} {shield=4%}를 3초 동안 얻습니다. 같은 스킬을 반복해 쓰면 세지 않습니다.',{vals:{skills:2,shield:.04,shieldMs:3000}}),
  U('tipWatch','U-G07','끝을 보는 자','gold','lance','{text=검 끝으로 적을 5번 맞힐 때마다 다음에 쓰는 스킬이} {damage=1.18배} 피해를 줍니다.',{vals:{hits:5,damage:1.18}}),
  U('escape','U-G08','피할 자리','gold','resolve','{hp} {text=35% 아래로 떨어지면} 주변 적을 밀어내고 1초 동안 {slow=70%} 느리게 합니다. 20초마다 발동할 수 있습니다.',{vals:{hpBelow:.35,slow:.3,slowMs:1000,push:500,radius:200,intervalMs:20000}}),
  U('turnEconomy','U-G10','회전의 경제','gold','storm','1초 안에 {text=서로 다른 적 5명을 베면} 대기시간이 가장 많이 남은 스킬의 남은 시간이 {cd=0.5초} 줄어듭니다(1초마다).',{vals:{targets:5,windowMs:1000,refundMs:500,intervalMs:1000}}),
  U('shards','U-G11','반짝이는 파편','gold','storm','적 투사체가 검이나 \'검벽\'에 닿으면 {text=가까운 적 2명에게} {atk=40%} 피해를 줍니다(투사체당 한 번). 파편이 생겨도 투사체는 계속 날아갑니다.',{vals:{targets:2,power:.4,range:320}}),
  U('echoArt','U-P01','메아리 검술','prismatic','storm','8초마다, {text=다음에 쓰는 공격 스킬이 0.6초 뒤} 같은 자리에서 23% 위력으로 한 번 더 터집니다.',{vals:{intervalMs:8000,power:.23}}),
  U('nebula','U-P02','칼날 성운','prismatic','storm','{text=검으로 8번 맞힐 때마다} 3초 동안 작은 위성 검 2개가 내 주위를 돌며 {atk=23%} 피해를 줍니다. 5초마다 발동할 수 있습니다.',{vals:{hits:8,intervalMs:5000,durationMs:3000,count:2,radius:95,power:.23}}),
  U('healToHarm','U-P03','회복의 반대편','prismatic','resolve','기본 {hp} 재생과 흡혈을 제외한 방법으로 {hp}을 {text=회복하면 2초 동안 주는 피해가} {damage=1.4배}로 늘어납니다.',{vals:{damage:1.4,durationMs:2000}}),
  U('weakSpot','U-P04','선명한 약점','prismatic','lance','검 치명타 확률이 {swordCrit=25%} 높아집니다. {crit}를 {text=맞은 적은 3초 동안} {def=1.08배} 피해를 받습니다.',{vals:{chance:.25,exposedMs:3000,damage:1.08}}),
  U('doom','U-P07','지연된 파국','prismatic','titan','10초마다, {text=다음에 처치한 적의 자리에서 1초 뒤 큰 폭발이 일어나} 주변에 {atk=175%} 피해를 줍니다.',{vals:{intervalMs:10000,radius:240,delayMs:1000,power:1.75}}),
  U('fourBreaths','U-P08','네 가지 호흡','prismatic','storm','{text=서로 다른 스킬 4개}를 쓰면 대기시간이 가장 많이 남은 스킬의 남은 시간이 {cd=20%} 줄어듭니다.',{vals:{skills:4,refund:.2}}),
];
// Former skills that now work as augments. `preview` is the Lab card sketch;
// the server skill engine owns the real effect (castHooks / periodic hooks).
const MOVED = [
  U('thornCloak','U-G15','보복 포화','gold','resolve','3초마다 한 번, 피해를 받으면 그 피해를 {guard=50%} 방어하고 {text=주변의 모든 적에게 칼날을 포물선으로 던져} {atk=50%} 피해를 줍니다.',
    {vals:{taken:.5,power:.5,range:320,radius:40,intervalMs:3000,flightMs:450},preview:{fx:[{t:'guard',dr:.5,ms:300}]}}),
  U('sanctuary','U-G16','수호 성역','gold','resolve','12초마다 발밑에 5초 동안 수호 성역이 펼쳐집니다. {text=성역 안에서는 매초} {hp=1.5%}를 회복하고 피해를 {guard=15%} 방어합니다.',
    {vals:{intervalMs:12000,radius:160,durationMs:5000,heal:.015,damageCut:.15},preview:{fx:[{t:'sanctum',r:160,ms:5000,heal:.015,dr:.15}]}}),
  U('timeShell','X-F01-T','시간 갑피','gold','resolve','\'회복\'을 쓴 뒤 3초 동안 {text=잃은 체력의 절반}을 3초가 끝나면 되찾습니다.',
    {vals:{durationMs:3000,share:.5},requires:'heal',exclusive:true}),
  U('fortress','X-W01-F','움직이는 성채','prismatic','titan','\'거대 검\'을 쓰면 {text=지속시간 동안} {shield=20%}를 얻고 검이 {len=1.2배} 길어집니다.\n{cd=-10%}',
    {vals:{lengthScale:1.2,shield:0.2,cooldownCut:.1},requires:'giant',exclusive:true}),
  U('hookStep','X-E02-H','갈고리 발걸음','gold','lance','\'돌진 베기\'가 앞쪽의 가장 가까운 적을 향해 저절로 방향을 잡습니다. 그 적에게 {atk=40%} 피해를 더 주고, 돌진 무적 시간이 0.4초 늘어납니다.',
    {vals:{invulnerableMs:400,range:420,radius:60,delayMs:200,power:.4,aimRange:400},requires:'dash',exclusive:true}),
  U('afterimage','X-E02-A','잔영 보법','gold','lance','\'돌진 베기\'를 쓰면 출발한 자리에 잔영이 남습니다. 0.6초 뒤 잔영이 주변을 베어 {atk=50%} 피해를 줍니다.',
    {vals:{radius:100,delayMs:600,power:.5},requires:'dash',exclusive:true,preview:{fx:[{look:'afterimage',t:'hit',shape:'circle',at:'self',r:100,delay:600,power:.5,tag:'echo'}]}}),
  U('chainRush','X-E02-C','연쇄 돌입','prismatic','lance','\'돌진 베기\'가 {text=적중하면 3초 안에 한 번 더 돌진할 수 있습니다}. 돌진 중 무적 시간이 0.4초 늘어납니다.',
    {vals:{invulnerableMs:400,maxChains:1,windowMs:3000,refundMs:60000},requires:'blink',exclusive:true}),
  U('retreatGust','X-E02-R','충격파','gold','lance','\'돌진 베기\'가 {text=끝나면 가장 가까운 적을 향해 검풍이 저절로 날아가} {atk=90%} 피해를 줍니다.',
    {vals:{power:.9,length:460,spread:50,delayMs:260,aimRange:450},requires:'blink',exclusive:true,preview:{fx:[{look:'retreatGust',t:'hit',shape:'cone',at:'self',len:300,spread:50*R,delay:260,power:.9}]}}),
  U('beatWalk','X-E02-B','박자 걷기','silver','lance','\'돌진 베기\'를 쓰면 1.5초 동안 피해가 {damage=+25%} 늘어납니다.',
    {vals:{damage:.25,durationMs:1500},requires:'dash',exclusive:true}),
  U('magnetLeap','X-R02-M','자력 도약','gold','titan','\'검 포탑\'이 서 있을 때 포탑 스킬을 다시 누르면 포탑 자리로 도약합니다. 지나간 길 위의 적에게 {atk=50%}, 착지한 곳 주변 적에게 {atk=60%} 피해를 주고 밀쳐냅니다(포탑 하나에 한 번).',
    {vals:{radius:140,landPower:.6,pathPower:.5,pathWidth:80,push:520,windowMs:9000},requires:'turret',exclusive:true,preview:{fx:[{look:'leapLanding',t:'hit',shape:'circle',at:'point',off:160,r:140,delay:400,power:1.2}]}}),
  U('turretWell','X-R02-G','포탑 중력장','gold','titan','\'검 포탑\'을 세우면 3초간 {text=주변 적을 포탑으로 끌어당깁니다}. {text=끝날 때 폭발해} {atk=110%} 피해를 줍니다.',
    {vals:{well:{shape:'circle',at:'self',r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000},blast:{shape:'circle',at:'self',r:240,delay:3000,power:1.1,tag:'wellEnd'}},requires:'turret',exclusive:true,preview:{fx:[{look:'turretWell',t:'hit',shape:'circle',at:'self',r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000},{look:'wellEnd',t:'hit',shape:'circle',at:'self',r:240,delay:3000,power:1.1,tag:'wellEnd'}]}}),
  U('stormTrail','X-D02-S','폭풍의 궤적','gold','storm','\'유체화\'하는 동안 {text=지나간 길에 2초 동안 검풍이 남아}, 그 위의 적에게 매초 {atk=45%} 피해를 줍니다.',
    {vals:{radius:55,durationMs:1,power:.45,spacing:60,intervalMs:1000,ticks:2},requires:'ghost',exclusive:true}),
  U('phoenix','X-Q03-P','불사조 검무','prismatic','storm','\'찌르기\'를 할 때마다 {atk=75%} 피해를 주는 {text=불꽃 검풍 3갈래가 함께 나갑니다}. {text=맞은 적은 3초간} 매초 {atk=20%} 화상 피해를 받습니다.\n{cd=-10%}',
    {vals:{power:.75,length:360,width:60,spread:20,burn:.2,burnMs:3000,cooldownCut:.1},requires:'thrust',exclusive:true,preview:{fx:[-1,0,1].map(function(k){return hit({look:'phoenix',shape:'line',at:'self',len:360,w:60,angle:k*20*R,power:.75,status:{burn:[.2,3000]},tag:'phoenix'});})}}),
  U('bladeRain','U-G17','검우','gold','storm','10초마다 {text=가장 가까운 적 위치에 4초 동안 검의 비가 내립니다}. 0.5초마다 주변 적에게 {atk=28%} 피해를 주고 {slow=40%} 느리게 합니다.',
    {vals:{intervalMs:10000,range:500,zone:{shape:'circle',at:'self',r:180,delay:300,ticks:8,every:500,power:.28,status:{slow:[.6,700]},tag:'rain',last:4000}},preview:{fx:[hit({look:'bladeRain',shape:'circle',at:'point',off:220,r:180,delay:300,ticks:8,every:500,power:.28,status:{slow:[.6,700]},tag:'rain',last:4000})]}}),
  U('gravityWell','U-G18','중력 우물','gold','titan','12초마다 {text=가장 가까운 적 자리에 3초간 주변 적을 끌어당기는 중력 우물이 생깁니다}. 끝나면 폭발해 {atk=110%} 피해를 줍니다.',
    {vals:{intervalMs:12000,range:500,well:{shape:'circle',at:'self',r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000},blast:{shape:'circle',at:'self',r:240,delay:3000,power:1.1,tag:'wellEnd'}},preview:{fx:[hit({look:'gravityWell',shape:'circle',at:'point',off:220,r:240,ticks:15,every:200,power:0,pull:80,tag:'well',last:3000}),hit({look:'wellEnd',shape:'circle',at:'point',off:220,r:240,delay:3000,power:1.1,tag:'wellEnd'})]}}),
  U('execCircle','U-P09','집행 원','prismatic','titan','12초마다 가장 가까운 적 주변에 원을 그려 0.9초 뒤 {atk=210%} 피해를 줍니다. {text=남은 체력이 30%를 넘지 않는 적에게} {damage=75%} 피해를 줍니다.',
    {vals:{intervalMs:12000,range:450,zone:{shape:'circle',at:'self',r:190,delay:900,power:2.1,low:[.3,.75],warn:true}},preview:{fx:[hit({look:'execCircle',shape:'circle',at:'point',off:200,r:190,delay:900,power:2.1,low:[.3,.75],warn:true})]}}),
  U('timeGarden','U-G19','시간 정원','gold','storm','20초마다 발밑에 5초 동안 시간 정원이 펼쳐집니다. {text=정원 안에서는 스킬} {cd} 회복 속도가 25% 빨라지고 적이 {slow=30%} 느려집니다.',
    {vals:{intervalMs:20000,rate:1.25,zone:{shape:'circle',at:'self',r:220,ticks:10,every:500,power:0,status:{slow:[.7,600]},tag:'garden',last:5000}},preview:{fx:[hit({look:'timeGarden',shape:'circle',at:'self',r:220,ticks:10,every:500,power:0,status:{slow:[.7,600]},tag:'garden',last:5000})]}}),
  U('kingsMarch','U-P10','검왕의 행진','prismatic','storm','18초마다 7초 동안 {text=작은 검 5개가 내 주위를 넓게 돌며}, 닿은 적에게 {atk=33%} 피해를 줍니다.',
    {vals:{intervalMs:18000,durationMs:7000,count:5,radius:230,power:.33},preview:{blades:{count:5,r:230,w:26,h:60,power:.33,ms:7000,speed:1.8},fx:[]}}),
  U('crescent','X-E02-Q','초승달 검기','gold','lance','\'돌진 베기\'가 {text=끝나면 앞쪽에 초승달 검기를 휘둘러} {atk=70%} 피해를 줍니다. 맞은 적은 2초 동안 {slow=50%} 느려집니다.',
    {vals:{power:.7,length:220,spread:110,delayMs:260,slow:.5,slowMs:2000},requires:'dash',exclusive:true,preview:{fx:[hit({look:'crescent',shape:'cone',at:'dest',len:220,spread:110*R,power:.7,status:{slow:[.5,2000]}})]}}),
  U('warBanner','U-G20','전투 깃발','gold','titan','12초마다 발밑에 7초 동안 {text=전투 깃발이 꽂히며}, {range} {text=안에서는 주는 피해가} {damage=18%} 늘고 {speed=1.2배} 빨라집니다.',
    {vals:{intervalMs:12000,radius:340,durationMs:7000,damage:.18,speed:1.2},preview:{fx:[{t:'banner',r:340,ms:7000,dmg:.35}]}}),
  U('emberBloom','X-F04-E','잿불 꽃','prismatic','storm','\'점화\'를 쓰면 {text=그 자리에 3초 동안 불꽃 장판이 깔려} 0.5초마다 {atk=15%} 피해를 주고, 장판에 닿은 적을 {text=3초 동안 불태워} 매초 {atk=18%} 피해를 줍니다.',
    {vals:{radius:250,power:.15,ticks:6,every:500,durationMs:3000,burn:.18,burnMs:3000},requires:'ignite',exclusive:true,preview:{fx:[hit({look:'emberField',shape:'circle',at:'self',r:250,power:.15,ticks:6,every:500,last:3000,status:{burn:[.18,3000]},tag:'ember'})]}}),
  U('lifeAnchor','U-G21','생명의 닻','gold','resolve','{text=체력이 최대치의 40%보다 낮을 때} 맞으면 8초간 닻을 남깁니다. 닻이 있는 동안 죽을 피해를 받으면 {text=닻으로 돌아가 체력 10%로 살아나고} 0.5초간 무적이 됩니다(40초마다).',
    {vals:{hpBelow:.4,durationMs:8000,heal:.1,invulnerableMs:500,intervalMs:40000}}),
  U('oath','U-P11','불굴의 맹세','prismatic','resolve','{text=죽을 피해를 받으면 8초 동안 체력이 1 아래로 떨어지지 않습니다}. 끝나면 {hp=25%}를 회복합니다(150초마다).',
    {vals:{durationMs:8000,heal:.25,intervalMs:150000}}),
  U('secondDawn','X-F01-D','두 번째 새벽','gold','resolve','\'회복\'을 쓰면 {shield=10%}를 4초 동안 얻고 {text=상태이상이 풀립니다}. 4초 동안 {speed=1.2배} 빨라집니다.',
    {vals:{shield:.1,shieldMs:4000,speed:1.2,speedMs:4000},requires:'heal',exclusive:true}),
];
function T(id,code,name,description,extra){return U(id,code,name,'transcendent','skill',description,extra);}
const TRANSCENDENT = [
  T('rainbowKing','T-01','일곱 빛의 검왕','{text=같은 크기의 검 2자루가 더 생겨} 모든 검이 무지개빛으로 빛납니다. 검으로 77번 맞힐 때마다 뭔가 터집니다!',{vals:{blades:2,hits:77,durationMs:7000,novaRadius:320,novaPower:5,novaPush:600,damage:.77,spinScale:1.77,heal:.15,shield:.2,speedScale:1.77,boltRange:420,boltCount:7,boltPower:7.77,rainRadius:340,rainIntervalMs:1000,rainTicks:7,rainPower:1.2,rainSlow:.6,rainSlowMs:700,needleSpread:10,needleLength:520,needleWidth:48,needlePower:4.9,needlePush:520,knockback:1100,giantPower:2,bladePower:.6}}),
  T('timeSplitter','T-02','시간을 가르는 자','공격 스킬이 {text=0.6초 뒤 같은 자리}에서 35% 위력으로 반복됩니다. {text=지속형 스킬은 1.5배} 오래갑니다.\n모든 스킬의 재사용 대기시간이 {cd=7.5%} 감소합니다.',{vals:{cooldownCut:.075,echoPower:.35,durationScale:1.5}}),
  T('endlessDance','T-03','끝나지 않는 검무','{text=서로 다른 스킬 3개}를 쓰면 4초간 검이 {spin=1.3배} 빨리 돌고 주는 피해가 {damage=13%} 늘어납니다. 모든 스킬의 남은 재사용 대기시간이 {cd=1초} 줄어듭니다.',{vals:{skills:3,durationMs:4000,damage:.13,refundMs:1000,spin:1.3}}),
  T('workshopHeart','T-04','무한 공방의 심장','8초마다 {text=작은 검 인형 2개가 3초 동안 나타나} {atk=55%} 피해를 주며 싸웁니다. \'검 포탑\'과 {text=인형의 피해가} {damage=35%} 늘어납니다.',{vals:{intervalMs:8000,count:2,radius:110,power:.55,bonus:.35,durationMs:3000}}),
  T('causalKnot','T-05','인과의 매듭','단 1회, {text=죽을 피해를 받으면 3초 전에 있던 자리로 돌아가} {hp=50%}로 살아나고 2.5초 동안 무적이 됩니다.',{vals:{rewindMs:3000,heal:.5,invulnerableMs:2500}}),
  T('devourerStar','T-06','별빛 폭발','2초마다 {text=주변 적 최대 5명에게 별빛을 터뜨려} {atk=100%} 피해를 주고 밀쳐냅니다.',{vals:{intervalMs:2000,targets:5,range:240,power:1,push:120}}),
  T('dawnForge','T-07','여명의 용광로','2초마다 {hp=3%}를 회복합니다. {text=회복량의 2배를 모아 다음 스킬을 쓸 때 주변에 폭발 피해를 줍니다}(최대 {atk=400%}, 2초마다).',{vals:{intervalMs:2000,healIntervalMs:2000,heal:.03,radius:220,gain:2,cap:4,power:1}}),
  T('galeResonance','T-08','검풍 공명','스킬을 쓸 때마다 가장 가까운 적 방향으로 {atk=180%}의 거대한 관통 검풍을 날립니다. 검풍에 맞은 적은 3초간 받는 피해가 {damage=25%} 늘어나고, 시전자는 3초간 주는 피해가 {damage=25%} 늘어납니다.',{vals:{length:620,width:140,speed:950,power:1.8,vuln:.25,vulnMs:3000,damage:.25,buffMs:3000,icdMs:400}}),
];
const NEW_AUGMENTS = EXCLUSIVE.concat(COMBOS,COMMONS,MOVED,TRANSCENDENT);

// The skill spec with the owner's exclusive augments applied. Returns a fresh
// object (never mutates the tables above).
function clone(o){return JSON.parse(JSON.stringify(o));}
// Exclusive augments that reshape a skill from their own coefficients, so Lab edits take effect.
const SPEC_TUNE={
  decoySwiftEscape:function(spec,v){spec.speed=[1+v.speed,v.speedMs];},
  wallHold:function(spec,v){spec.duration+=v.extraMs;spec.fx.forEach(function(f){if(f.t==='wall')f.ms+=v.extraMs;});},
  wallFortify:function(spec,v){spec.duration+=v.extraMs;spec.fx.forEach(function(f){if(f.t==='wall'){f.ms+=v.extraMs;f.power=+(f.power*(1+v.damage)).toFixed(3);}});},
  sawRapidTeeth:function(spec,v){spec.fx.forEach(function(f){if(f.tag==='saw'&&f.every){f.every=Math.max(50,Math.round(f.every*(1-v.intervalCut)));if(f.last)f.ticks=Math.max(1,Math.ceil(f.last/f.every));}});},
  veilThickLayer:function(spec,v){spec.duration+=v.extraMs;if(spec.spin)spec.spin[1]+=v.extraMs;if(spec.speed)spec.speed[1]+=v.extraMs;if(spec.length)spec.length[1]+=v.extraMs;spec.fx.forEach(function(f){if(f.t==='shield'){f.ms+=v.extraMs;f.pct=+(f.pct+v.bonusShield).toFixed(3);}});},
  veilSwiftOrbit:function(spec,v){if(spec.spin)spec.spin[0]=+(spec.spin[0]+v.spin).toFixed(3);spec.speed=[1+v.speed,spec.duration];},
  veilLongBlade:function(spec,v){spec.length=[1+v.length,spec.duration];},
  parryTaunt(spec,v){
    spec.fx.push(hit({look:'plain',shape:'circle',at:'self',follow:true,r:v.radius,ticks:Math.max(1,Math.round(v.durationMs/100)),every:100,power:0,pull:v.pull,tag:'taunt',last:v.durationMs}));
  },
  parryExtend(spec,v){
    spec.duration+=v.extendMs;
    spec.fx.forEach(function(f){if(f.t==='guard'||f.t==='parry')f.ms+=v.extendMs;});
  },
  decoySwap(spec,v){spec.recast=v.windowMs;},
  ironStance(spec){spec.cleanse=spec.duration;},

};
function tuneNeedleRain(spec, owned) {
  const set = new Set(owned || []);
  const valOf = function(aid) {
    const a = EXCLUSIVE.find(function(x){return x.id===aid;});
    return a && a.vals ? a.vals : {};
  };
  const first = spec.fx[0];
  if (!first) return;
  let n = spec.fx.length;
  if (set.has('needleScatter')) n += Math.max(0, valOf('needleScatter').extraNeedles || 0);
  if (set.has('needleCurtain')) n += Math.max(0, valOf('needleCurtain').extraNeedles || 0);
  if (set.has('russianNeedles')) n += Math.max(1, valOf('russianNeedles').extraNeedles || 1);
  if (set.has('needleFrostTip')) n += Math.max(1, valOf('needleFrostTip').extraNeedles || 1);
  const focusMult = set.has('needleFocus') ? (valOf('needleFocus').spreadScale || 0.5) : 1;
  if (set.has('needleCurtain')) {
    const cv = valOf('needleCurtain');
    const pwr = cv.power ?? first.power;
    const arc = (cv.arcDeg || 90) * focusMult * R;
    spec.fx = Array.from({length: n}, function(_, i) {
      return Object.assign({}, first, {angle: n > 1 ? (i / (n - 1) - 0.5) * arc : 0, delay: 0, power: pwr, tag: i === n - 1 ? 'needle4' : 'needle' + i});
    });
    spec.duration = 100;
  } else {
    const spread = (set.has('needleScatter') ? (valOf('needleScatter').spread || 8) : 6) * focusMult * R;
    spec.fx = Array.from({length: n}, function(_, i) {
      return Object.assign({}, first, {angle: (i - (n - 1) / 2) * spread, delay: i * 100, tag: i === n - 1 ? 'needle4' : 'needle' + i});
    });
    spec.duration = n * 100;
  }
  if (set.has('xQ07') && spec.fx.length) {
    const last = spec.fx[spec.fx.length - 1];
    last.power = 1.5;
    last.red = true;
  }
  if (set.has('heavyNeedles')) {
    const v = valOf('heavyNeedles');
    spec.fx.forEach(function(f){f.push = 0; f.power = Math.round(f.power * (1 + v.damage) * 1000) / 1000;});
  }
  if (set.has('homingNeedles')) {
    const v = valOf('homingNeedles');
    spec.fx.forEach(function(f){f.power = Math.round(f.power * (1 + v.damage) * 1000) / 1000;});
  }
  if (set.has('piercingNeedles')) {
    const v = valOf('piercingNeedles');
    spec.fx.forEach(function(f){f.len = Math.round(f.len * v.lenScale);});
  }
  if (set.has('needleFrostTip')) {
    const v = valOf('needleFrostTip');
    spec.fx.forEach(function(f){f.status = Object.assign({}, f.status || {}, {slow: [v.slow, v.slowMs]});});
  }
}
function tuneSawThrow(spec, owned) {
  const set = new Set(owned || []);
  const valOf = function(aid) {
    const a = EXCLUSIVE.find(function(x){return x.id===aid;});
    return a && a.vals ? a.vals : {};
  };
  const baseSaw = spec.fx[0];
  if (!baseSaw) return;
  const hasMayhem = set.has('sawMayhem');
  const hasPierce = set.has('sawPierce');
  const hasSkate = set.has('sawSkate');
  const hasTwin = set.has('sawTwin');
  const hasLinger = set.has('sawLinger');
  const hasMill = set.has('sawMillCore');
  const lv = valOf('sawLinger');
  const thrownSaw = clone(baseSaw);
  if (hasMill) {
    const mill = valOf('sawMillCore');
    thrownSaw.r = Math.round(thrownSaw.r * mill.sizeScale);
  }
  if (hasMayhem) {
    const mv = valOf('sawMayhem');
    delete thrownSaw.flight; delete thrownSaw.ticks; delete thrownSaw.every;
    const pierceCombo = hasPierce;
    thrownSaw.bounce = {speed: mv.speed, max: mv.maxBounces, rehitMs: pierceCombo ? Math.round(mv.rehitMs / 2) : mv.rehitMs, pierce: pierceCombo};
    thrownSaw.last = mv.durationMs + (hasLinger ? (lv.extraMs || 1200) : 0);
    thrownSaw.power = mv.power;
  } else if (hasPierce) {
    const pv = valOf('sawPierce');
    const range = ((thrownSaw.flight && thrownSaw.flight.range) || 300) * pv.rangeScale;
    delete thrownSaw.flight;
    thrownSaw.drift = pv.speed;
    thrownSaw.every = pv.everyMs;
    thrownSaw.last = Math.round(range / pv.speed * 1000) + (hasLinger ? (lv.extraMs || 1200) : 0);
    thrownSaw.ticks = Math.max(1, Math.floor(thrownSaw.last / pv.everyMs));
    thrownSaw.power = pv.power;
  } else if (hasMill) {
    const mill = valOf('sawMillCore');
    spec.duration = mill.durationMs + (hasLinger ? (lv.extraMs || 1200) : 0);
    thrownSaw.power = mill.power;
    thrownSaw.ticks = Math.max(1, Math.round(spec.duration / mill.everyMs) + 1);
  } else if (hasLinger) {
    if (thrownSaw.ticks) thrownSaw.ticks += (lv.extraTicks || 4);
    spec.duration += (lv.extraMs || 1200);
  }
  let thrownSaws = [thrownSaw];
  if (hasTwin) {
    const tv = valOf('sawTwin');
    thrownSaws = [-1, 1].map(function(side) {
      return Object.assign({}, clone(thrownSaw), {
        angle: side * tv.angle * R,
        power: Math.round(thrownSaw.power * (1 - tv.damageCut) * 1000) / 1000
      });
    });
  }
  if (hasSkate) {
    const sv = valOf('sawSkate');
    const skateDur = sv.durationMs + (hasLinger ? (lv.extraMs || 1200) : 0);
    const skateSaw = Object.assign({}, clone(baseSaw), {
      follow: true, skate: true, look: 'sawSkate', r: sv.radius, every: sv.everyMs,
      ticks: Math.max(1, Math.round(skateDur / sv.everyMs)),
      power: sv.power, last: skateDur
    });
    delete skateSaw.flight;
    spec.move = {kind: 'dash', dist: sv.dist, ms: sv.durationMs};
    if (hasMayhem || hasPierce || hasTwin) {
      spec.fx = [skateSaw].concat(thrownSaws);
      spec.duration = Math.max(skateDur, spec.duration);
    } else {
      spec.fx = [skateSaw];
      spec.duration = skateDur;
    }
  } else {
    spec.fx = thrownSaws;
  }
}
function tuneSwordWall(spec, owned) {
  const set = new Set(owned || []);
  const valOf = function(aid) {
    const a = EXCLUSIVE.find(function(x){return x.id===aid;});
    return a && a.vals ? a.vals : {};
  };
  const hasCitadel = set.has('wallCitadel');
  const hasRound = set.has('roundWall');
  const hasRear = set.has('rearWall');
  if (hasCitadel) {
    spec.duration = valOf('wallCitadel').durationMs;
  } else if (hasRound) {
    spec.duration = valOf('roundWall').durationMs;
  }
  spec.fx.forEach(function(f) {
    if (f.t === 'wall') f.ms = spec.duration;
  });
  if (hasRear) {
    const rv = valOf('rearWall');
    spec.fx.forEach(function(f) {
      if (f.t === 'wall') {
        f.len = Math.round(f.len * rv.lenScale);
        f.off = -f.off;
      }
    });
  }
}
function tuneIaido(spec, owned) {
  const set = new Set(owned || []);
  const valOf = function(aid) {
    const a = EXCLUSIVE.find(function(x){return x.id===aid;});
    return a && a.vals ? a.vals : {};
  };
  const cut = spec.fx.find(function(f){return f.t==='hit';});
  if (!cut) return;
  const hasSpirit = set.has('iaidoSpiritBomb');
  const hasEarth = set.has('earthSplitIaido');
  const hasHorizon = set.has('horizon');
  const hasCharge = set.has('iaidoCharge');
  const hasCircle = set.has('iaidoCircle');
  const hasFocus = set.has('iaidoFocus');
  const hasStill = set.has('sheathStillness');
  const hasTrail = set.has('iaidoTrail');
  const hasSlow = set.has('iaidoTimeSlow');
  const hasQuick = set.has('iaidoQuickDraw');
  if (hasSpirit) {
    const sv = valOf('iaidoSpiritBomb');
    spec.cooldown = Math.round(spec.cooldown * (sv.cooldownScale || 3.5));
  }
  const baseChargeMs = hasSpirit ? (valOf('iaidoSpiritBomb').chargeMs || 1800) : hasCharge ? (valOf('iaidoCharge').chargeMs || 1100) : (spec.duration || 600);
  const chargeMs = hasQuick ? Math.round(baseChargeMs * (1 - (valOf('iaidoQuickDraw').prepCut || 0.4))) : baseChargeMs;
  spec.speed = [0, chargeMs];
  spec.duration = chargeMs;
  cut.delay = chargeMs;
  let lenMult = 1, wMult = 1, powMult = 1;
  if (hasHorizon) { lenMult *= 2; wMult *= 2; }
  if (hasCharge) { const cv = valOf('iaidoCharge'); lenMult *= (cv.lenScale || 1.5); wMult *= (cv.wScale || 1); powMult *= (cv.powerScale || 2); }
  if (hasSpirit) { const sv = valOf('iaidoSpiritBomb'); wMult *= (sv.widthScale || 3); powMult *= (sv.powerScale || 6); cut.spiritBomb = true; }
  if (hasCircle) {
    const civ = valOf('iaidoCircle');
    cut.shape = 'circle';
    const rMult = Math.sqrt(lenMult * (hasEarth || hasSpirit ? 1.5 : 1));
    cut.r = Math.min(520, Math.round(civ.radius * rMult));
    const lenToDmg = hasEarth && lenMult > 1 ? lenMult : 1;
    cut.power = Math.round(cut.power * civ.powerScale * powMult * lenToDmg * 1000) / 1000;
  } else if (hasEarth || hasSpirit) {
    const maxLen = Math.max(hasEarth ? (valOf('earthSplitIaido').len || 1400) : 0, hasSpirit ? (valOf('iaidoSpiritBomb').len || 1400) : 0);
    cut.len = maxLen;
    cut.w = Math.round(cut.w * wMult);
    const lenToDmg = hasEarth && lenMult > 1 ? lenMult : 1;
    cut.power = Math.round(cut.power * powMult * lenToDmg * 1000) / 1000;
  } else {
    cut.len = Math.round(cut.len * lenMult);
    cut.w = Math.round(cut.w * wMult);
    cut.power = Math.round(cut.power * powMult * 1000) / 1000;
  }
  const dr = (hasFocus ? (valOf('iaidoFocus').damageCut || 0.75) : 0.5) + (hasStill ? (valOf('sheathStillness').damageCut || 0) : 0);
  spec.fx.push({t: 'guard', dr: Math.min(1, dr), ms: chargeMs});
  if (hasEarth) {
    const ev = valOf('earthSplitIaido');
    spec.fx.push(hit(Object.assign(
      cut.shape === 'circle' ? {look: 'ringBurst', shape: 'circle', at: 'self', r: cut.r} : {look: 'slashLine', shape: 'line', at: 'self', len: cut.len, w: cut.w},
      {delay: cut.delay, every: ev.intervalMs, ticks: Math.round(ev.durationMs / ev.intervalMs), last: ev.durationMs, power: ev.power, tag: 'scorch'}
    )));
  }
  if (hasTrail) {
    const tv = valOf('iaidoTrail');
    spec.fx.push(hit(Object.assign(
      cut.shape === 'circle' ? {look: 'iaidoTrail', shape: 'circle', at: 'self', r: cut.r} : {look: 'iaidoTrail', shape: 'line', at: 'self', len: cut.len, w: cut.w},
      {delay: cut.delay, every: tv.intervalMs, ticks: Math.max(1, Math.round(tv.durationMs / tv.intervalMs)), last: tv.durationMs, power: tv.power, tag: 'iaidoTrail'}
    )));
  }
  if (hasSlow) {
    const tsv = valOf('iaidoTimeSlow');
    spec.fx.push(hit({look: 'ringBurst', shape: 'circle', at: 'self', follow: true, r: tsv.radius, ticks: Math.max(1, Math.round(chargeMs / 100)), every: 100, power: 0, status: {slow: [tsv.slow, 300]}, last: chargeMs, tag: 'slowField'}));
  }
}
function tuneCrossScar(spec, owned) {
  const set = new Set(owned || []);
  const valOf = function(aid) {
    const a = NEW_AUGMENTS.find(function(x){return x.id===aid;});
    return a && a.vals ? a.vals : {};
  };
  if (set.has('crossStar')) {
    const sv = valOf('crossStar');
    [0, 90].forEach(function(deg) {
      spec.fx.push(hit({look: 'crossScar', shape: 'line', at: 'nearestPoint', range: 460, off: 160, centered: true, len: 400, w: 84, angle: deg * R, power: sv.power, tag: 'star'}));
    });
    spec.scarSwing.strokes=4;
  }
  if (set.has('chainStroke')) {
    const cv = valOf('chainStroke');
    spec.fx.forEach(function(f) {
      if (f.t === 'hit' && f.len) f.len = Math.round(f.len * (1 + (cv.length || 0.4)));
    });
  }
  if (set.has('crossWideCut')) {
    const wv = valOf('crossWideCut');
    spec.fx.forEach(function(f) {
      if (f.t === 'hit' && f.w) f.w = Math.round(f.w * (wv.widthScale || 1.45));
    });
  }
  if (set.has('lingeringScar')) {
    const lv = valOf('lingeringScar');
    const echoes = spec.fx.filter(function(f){return f.t==='hit';}).map(function(f, i) {
      f.scarId = i;
      return Object.assign({}, clone(f), {
        echoOf: i,
        look: 'scarEcho',
        delay: lv.everyMs, every: lv.everyMs,
        ticks: Math.max(1, Math.round(lv.durationMs / lv.everyMs)),
        last: lv.durationMs, power: lv.power,
        status: {slow: [lv.slow || 0.3, lv.slowMs || 600]},
        tag: 'scarEcho'
      });
    });
    spec.fx = spec.fx.concat(echoes);
  }
  if (set.has('crossNeedleBurst')) {
    const nv = valOf('crossNeedleBurst');
    if (nv.cooldownCut) spec.cooldown = Math.round(spec.cooldown * (1 - nv.cooldownCut));
  }
}
const ALL=NEW_SKILLS.concat(NEW_SPELLS);
function specFor(id,owned){
  const base=ALL.find(function(s){return s.id===id;});
  if (!base) return null;
  const spec=clone(base);
  (owned||[]).forEach(function(aid){
    const a=EXCLUSIVE.find(function(x){return x.id===aid&&x.requires===id;});
    if (!a) return;
    if (id==='swordWall'&&a.vals) {
      if (a.vals.cooldownCut) spec.cooldown=Math.round(spec.cooldown*(1-a.vals.cooldownCut));
      if (a.vals.charges) spec.charges=1+a.vals.charges;
    } else if (a.vals&&a.vals.cooldownCut&&!(a.patch&&a.patch.cooldownCut)) spec.cooldown=Math.round(spec.cooldown*(1-a.vals.cooldownCut));
    if (SPEC_TUNE[aid]&&a.vals) SPEC_TUNE[aid](spec,a.vals);
    if (!a.patch) return;
    const p=a.patch;
    if (p.addFx) spec.fx=spec.fx.concat(clone(p.addFx));
    if (p.setTag) Object.keys(p.setTag).forEach(function(tag){spec.fx.forEach(function(f){if(f.tag===tag)Object.assign(f,p.setTag[tag]);});});
    if (p.setT) Object.keys(p.setT).forEach(function(t){spec.fx.forEach(function(f){if(f.t===t)Object.assign(f,p.setT[t]);});});
    if (p.scaleT) Object.keys(p.scaleT).forEach(function(t){spec.fx.forEach(function(f){if(f.t===t)Object.keys(p.scaleT[t]).forEach(function(k){if(typeof f[k]==='number')f[k]=Math.round(f[k]*p.scaleT[t][k]);});});});
    if (p.blades) Object.assign(spec.blades,p.blades);
    if (p.cooldownCut) spec.cooldown=Math.round(spec.cooldown*(1-p.cooldownCut));
    ['description','duration','recast','recasts','follow','after'].forEach(function(k){if(p[k]!==undefined)spec[k]=p[k];});
    if (p.speed===null) delete spec.speed;
  });
  if (id === 'needleRain') tuneNeedleRain(spec, owned);
  if (id === 'sawThrow') tuneSawThrow(spec, owned);
  if (id === 'swordWall') tuneSwordWall(spec, owned);
  if (id === 'iaido') tuneIaido(spec, owned);
  if (id === 'crossScar') tuneCrossScar(spec, owned);
  if (id==='parryStance'&&(owned||[]).indexOf('parryReach')>=0) {
    const reach=EXCLUSIVE.find(function(x){return x.id==='parryReach';}).vals.radius;
    spec.fx.forEach(function(f){if(f.t==='parry')f.r=Math.round(f.r*(1+reach));});
  }
  if ((owned||[]).indexOf('timeSplitter')>=0&&(id==='parryStance'||id==='swordWall')) {
    if (spec.duration) spec.duration=Math.round(spec.duration*1.5);
    spec.fx.forEach(function(f){if(f.ms)f.ms=Math.round(f.ms*1.5);});
  }
  if (id==='sawThrow') {
    spec.duration=Math.max(0,spec.duration);
    spec.fx.forEach(function(f){
      if(f.tag!=='saw'||!f.flight)return;
      f.ticks=Math.max(1,Math.floor(f.ticks));
      f.every=f.ticks>1?spec.duration/(f.ticks-1):0;
      f.flight.landMs=spec.duration;
    });
  }
  return spec;
}
module.exports={NEW_SKILLS,NEW_SPELLS,NEW_AUGMENTS,EXCLUSIVE,COMBOS,COMMONS,MOVED,TRANSCENDENT,CODES,specFor,CROSS_SCAR_SWING,crossScarDuration};
