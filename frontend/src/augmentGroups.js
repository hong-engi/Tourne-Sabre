// How the Lab's 증강 tab orders its cards. This is review-only classification,
// so it stays out of the shared game rules.
const CONCEPTS=[
  ['crit','치명타'],['damage','피해 강화·처형'],['reach','검 길이'],['spin','검 회전'],
  ['blades','추가 검·분신·구슬'],['skill','스킬 위력·재발동'],['cast','재사용 대기·스킬 순환'],
  ['move','이동·돌진'],['auto','자동 공격·장판'],['blast','폭발·연쇄 피해'],
  ['status','화상·출혈'],['control','밀치기·둔화·기절·끌어당김'],['heal','회복·부활'],
  ['guard','보호막·피해 감소'],['projectile','투사체 대응'],['growth','경험치'],
];

// The first concept decides where a card is listed.
const TAGS={
  crit:'critEdge keenEye heavyCrit critTip critThrust critHeal critChain critExecute critShock critBurst critLord weakSpot',
  damage:'pierce tip riposte firstBeat glassCannon berserk debt guillotine brink healToHarm tipWatch balance beatWalk warBanner',
  reach:'length runner reach colossus titanForm duration',
  spin:'spin top cyclone bloodlust',
  blades:'doubleEdge extraBlade bladeStorm guardians nebula kingsMarch rainbowKing orb orbPrism mirror mirrorDash afterimage turretTwin turretCommand frenzy xW01 xR01 combo2 workshopHeart',
  skill:'longThrow momentum reverse xQ01 horizon xQ08 xR02 xR03 echoArt timeSplitter combo5 crescent retreatGust phoenix emberBloom xF07 endlessDance',
  cast:'haste perpetual chain execute twin xQ03 chainRush turnEconomy fourBreaths timeGarden',
  move:'fleet pursuit pursuitDash hookStep xD02 xD05 stormTrail magnetLeap',
  auto:'stormLord gravity bladeRain execCircle bloodSeal devourerStar sanctuary',
  blast:'corpseBomb chainReaction doom lightning stormMath aftershock blinkStrike heatLeft dawnForge chaosConcert xF02 xF04 xD04 xW02 xE02',
  status:'xQ02 kindling wildfire xW08',
  control:'knockback tempest quake frostlet gravityWell turretWell xQ05 xQ07 xQ10 xF03 xF08 xD01 xD03',
  heal:'vampire vampLord breather tidy smallWin scarCollector immortal causalKnot secondDawn xF11',
  guard:'armor spoils thorns thornCloak toughen sheath glance fillGap crisisSplit frostMail fortress timeShell escape xW03',
  projectile:'parry shards xW07 chrono',
  growth:'harvest scent',
};

// Augments worth comparing side by side because they feed or replace each other.
const FAMILIES=[
  ['추가 검 늘리기','doubleEdge extraBlade bladeStorm guardians rainbowKing nebula kingsMarch workshopHeart'],
  ['수호 구슬','orb orbPrism'],
  ['분신·잔영','mirror mirrorDash afterimage'],
  ['치명타 확률 쌓기','critEdge keenEye heavyCrit critTip critExecute critThrust'],
  ['치명타 발동 효과','critChain critBurst critShock weakSpot critHeal critLord'],
  ['칼끝 맞히기','tip critTip tipWatch quake'],
  ['긴 검','length runner colossus titanForm firstBeat fortress'],
  ['처형·마무리','guillotine critExecute execute execCircle'],
  ['처치 폭발','corpseBomb chainReaction doom'],
  ['벼락','lightning stormLord stormMath xD03'],
  ['화상·출혈','kindling wildfire emberBloom xF04 xW08 xQ02 phoenix scarCollector'],
  ['처치 회복·흡혈','vampire vampLord spoils smallWin scarCollector critHeal'],
  ['회복 연계','breather tidy healToHarm dawnForge debt timeShell secondDawn'],
  ['위기 생존','berserk brink chrono escape immortal causalKnot crisisSplit'],
  ['맞고 되갚기','armor toughen thorns thornCloak riposte'],
  ['재사용 대기 단축','haste perpetual timeSplitter fourBreaths turnEconomy timeGarden'],
  ['스킬 섞어 쓰기','fillGap fourBreaths endlessDance chaosConcert sheath'],
  ['한 번 더 터지기','echoArt timeSplitter aftershock xQ08'],
  ['중력·끌어당김','gravity gravityWell turretWell xQ10 tempest balance'],
  ['발밑 장판','sanctuary timeGarden warBanner frostMail'],
  ['자동 공격','bladeRain execCircle gravityWell devourerStar bloodSeal stormLord'],
  ['투사체 막기','parry shards xW07 orb'],
  ['경험치','harvest scent'],
];

const words=s=>s.split(' ');
const conceptsOf=id=>CONCEPTS.filter(([k])=>words(TAGS[k]).includes(id)).map(([k])=>k);
const TIER_ORDER=['silver','gold','prismatic','transcendent'];
const SORTS=[['tier','등급'],['concept','컨셉'],['skill','스킬'],['family','연관 계열']];

const conceptRank=id=>{const i=CONCEPTS.findIndex(([k])=>words(TAGS[k]).includes(id));return i<0?CONCEPTS.length:i;};
const byTier=(a,b)=>TIER_ORDER.indexOf(a.tier)-TIER_ORDER.indexOf(b.tier)||conceptRank(a.id)-conceptRank(b.id);

// [{key,title,items}] in display order; empty groups are dropped. Skill and
// family views list a card under every group it belongs to.
function groupAugments(items,sort,rules){
  const rest=(title,groups)=>({key:'rest',title,items:items.filter(i=>!groups.some(g=>g.items.includes(i)))});
  let groups;
  if(sort==='concept'){
    groups=CONCEPTS.map(([key,title],n)=>({key,title,items:items.filter(i=>conceptRank(i.id)===n)}));
    groups.push(rest('미분류',groups));
  }else if(sort==='skill'){
    groups=rules.SKILLS.concat(rules.SPELLS).map(s=>({key:s.id,title:s.name,items:items.filter(i=>i.requires.includes(s.id))}));
    const needsMove=id=>rules.AUGMENTS.some(a=>a.id===id&&a.needsMove);
    groups.push({key:'move',title:'이동기 공통',items:items.filter(i=>needsMove(i.id))});
    groups.push(rest('스킬 조건 없음',groups));
  }else if(sort==='family'){
    groups=FAMILIES.map(([title,ids])=>({key:title,title,items:words(ids).map(id=>items.find(i=>i.id===id)).filter(Boolean)}));
    groups.push(rest('계열 없음',groups));
  }else{
    groups=TIER_ORDER.map(t=>({key:t,title:rules.TIERS.find(x=>x.id===t).name,items:items.filter(i=>i.tier===t)}));
  }
  return groups.filter(g=>g.items.length).map(g=>Object.assign(g,{items:g.items.slice().sort(byTier)}));
}

// Related augments for one card, grouped by the reason they are related.
function relatedAugments(item,items,rules){
  const needs=id=>(rules.AUGMENTS.find(a=>a.id===id)||{}).needsAugment;
  const others=items.filter(i=>i.section==='augment'&&i.id!==item.id);
  const chain=others.filter(i=>needs(i.id)===item.id||needs(item.id)===i.id);
  const direct=chain.length?[{key:'chain',title:'선행·후속',items:chain}]:[];
  const shared=groupAugments(others,'skill',rules).filter(g=>item.requires.includes(g.key))
    .map(g=>Object.assign(g,{title:g.title+' 증강'}));
  const families=FAMILIES.filter(([,ids])=>words(ids).includes(item.id)).map(([title,ids])=>(
    {key:title,title,items:others.filter(i=>words(ids).includes(i.id)&&!chain.includes(i)).sort(byTier)})).filter(g=>g.items.length);
  return direct.concat(shared,families);
}

export {CONCEPTS,TAGS,FAMILIES,SORTS,conceptsOf,groupAugments,relatedAugments};
