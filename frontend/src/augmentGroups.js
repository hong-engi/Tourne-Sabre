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
  crit:'critEdge keenEye heavyCrit critTip critThrust critHeal critChain critExecute critShock critBurst critLord weakSpot critConversion',
  damage:'pierce tip riposte firstBeat glassCannon berserk debt guillotine brink healToHarm tipWatch balance beatWalk warBanner',
  reach:'length runner reach colossus titanForm duration',
  spin:'spin top cyclone bloodlust',
  blades:'doubleEdge extraBlade bladeStorm guardians nebula kingsMarch rainbowKing orb orbPrism orbVolley mirror mirrorDash afterimage turretTwin turretCommand frenzy xW01 xR01 combo2 workshopHeart',
  skill:'longThrow momentum reverse xQ01 horizon xQ08 xR02 xR03 echoArt timeSplitter combo5 crescent retreatGust phoenix emberBloom xF07 endlessDance',
  cast:'haste perpetual chain execute twin xQ03 chainRush turnEconomy fourBreaths timeGarden',
  move:'fleet pursuit pursuitDash hookStep xD02 xD05 stormTrail magnetLeap',
  auto:'stormLord gravity bladeRain execCircle bloodSeal devourerStar sanctuary',
  blast:'corpseBomb chainReaction doom lightning stormMath aftershock blinkStrike heatLeft dawnForge chaosConcert xF02 xF04 xD04 xW02 xE02',
  status:'xQ02 kindling wildfire xW08',
  control:'knockback tempest quake frostlet gravityWell turretWell xQ05 xQ07 xQ10 xF03 xF08 xD01 xD03',
  heal:'vampire vampLord breather tidy smallWin scarCollector immortal causalKnot secondDawn xF11',
  guard:'armor spoils thorns thornBastion thornCloak toughen sheath glance fillGap crisisSplit frostMail fortress timeShell escape untouchable xW03',
  projectile:'parry shards xW07 chrono',
  growth:'harvest scent',
};

// Weaker to stronger forms of one effect. Only a pair joined by needsAugment is
// a real prerequisite; the rest are offered independently.
const UPGRADES=[
  'orb orbPrism orbVolley',
  'thorns thornBastion',
  'doubleEdge extraBlade bladeStorm rainbowKing',
  'haste perpetual',
  'echoArt timeSplitter',
  'corpseBomb chainReaction',
  'vampire vampLord',
  'keenEye critLord',
  'immortal causalKnot',
];
const words=s=>s.split(' ');
const conceptsOf=id=>CONCEPTS.filter(([k])=>words(TAGS[k]).includes(id)).map(([k])=>k);
const TIER_ORDER=['silver','gold','prismatic','transcendent'];
const SORTS=[['tier','등급'],['concept','컨셉'],['skill','스킬'],['upgrade','강화 단계']];

const conceptRank=id=>{const i=CONCEPTS.findIndex(([k])=>words(TAGS[k]).includes(id));return i<0?CONCEPTS.length:i;};
const byTier=(a,b)=>TIER_ORDER.indexOf(a.tier)-TIER_ORDER.indexOf(b.tier)||conceptRank(a.id)-conceptRank(b.id);

// One group per upgrade line, weakest first.
function upgradeLines(items,rules){
  const find=(list,id)=>list.find(i=>i.id===id);
  return UPGRADES.map(line=>{
    const ids=words(line),all=ids.map(id=>find(rules.AUGMENTS,id));
    const required=all.some(a=>a.needsAugment);
    return {key:ids[0],title:`${all.map(a=>a.name).join(' → ')} · ${required?'앞 증강이 있어야 등장':'따로 선택 가능'}`,
      ids,items:ids.map(id=>find(items,id)).filter(Boolean)};
  });
}

// [{key,title,items}] in display order; empty groups are dropped. The skill view
// lists a card under every skill it needs.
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
  }else if(sort==='upgrade'){
    return upgradeLines(items,rules).filter(g=>g.items.length);
  }else{
    groups=TIER_ORDER.map(t=>({key:t,title:rules.TIERS.find(x=>x.id===t).name,items:items.filter(i=>i.tier===t)}));
  }
  return groups.filter(g=>g.items.length).map(g=>Object.assign(g,{items:g.items.slice().sort(byTier)}));
}

// Related augments for one card, grouped by the reason they are related.
function relatedAugments(item,items,rules){
  const others=items.filter(i=>i.section==='augment'&&i.id!==item.id);
  const upgrades=upgradeLines(others,rules).filter(g=>g.ids.includes(item.id)&&g.items.length);
  const shared=groupAugments(others,'skill',rules).filter(g=>item.requires.includes(g.key))
    .map(g=>Object.assign(g,{title:g.title+' 증강'}));
  return upgrades.concat(shared);
}

export {CONCEPTS,TAGS,UPGRADES,SORTS,conceptsOf,groupAugments,relatedAugments};
