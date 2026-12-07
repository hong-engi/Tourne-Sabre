// Skill / spell / augment catalog for the Lab codex tabs and the
// tools/feedback page. Browser-safe CommonJS: the feedback server requires it
// with the current gameRules, the Lab imports it in the bundle.

// Rough preview sketches for the original abilities (no fx data in gameRules).
const L=o=>Object.assign({t:'hit',shape:'line',at:'self'},o),O=o=>Object.assign({t:'hit',shape:'circle',at:'self'},o);
const ORIGINAL={
  reverse:{classicReverse:true,spin:[-20/3,300],fx:[]}, giant:{length:[1.6,3000],fx:[]}, accel:{spin:[1.5,3000],fx:[]},
  thrust:{fx:[L({look:'plain',len:230,w:40})]}, dash:{move:{kind:'dash',dist:320,ms:260},fx:[{t:'hit',look:'plain',shape:'cone',at:'dest',len:150,spread:1.6}]},
  twinBlade:{twin:true,fx:[]}, turret:{turret:true,fx:[]}, boomerang:{fx:[L({look:'plain',len:300,w:50}),L({look:'plain',len:300,w:50,delay:450})]},
  slam:{fx:[O({look:'outline',r:260,status:{slow:[.5,3000]}})]}, blink:{move:{kind:'dash',dist:320,ms:260},fx:[{t:'hit',look:'plain',shape:'cone',at:'dest',len:150,spread:1.6}]}, ghost:{speed:[1.45,6000],phase:6000,ghostTrail:true,fx:[]},
  heal:{fx:[{t:'heal'}]}, barrier:{fx:[{t:'shield'}]}, exhaust:{fx:[O({look:'plain',r:200,power:0,status:{slow:[.4,3000]}})]},
  smite:{fx:[{t:'hit',look:'plain',shape:'circle',at:'nearest',r:60}]}, ignite:{fire:true,fx:[]},
};
const COMBAT_PREVIEWS=new Set(['lightWrist','bloodiedBlade','heavySwing','ironOrbit','closeCombat','overloadSpin','decisiveHit',
  'criticalOpening','bleedingEdge','critHarvest','overkill','deathSentence','battleRhythm','bloodPrice']);
const WALL_PREVIEWS=new Set(['wallLaunch','wallPassage','wallNet','wallIntercept','wallCitadel','roundWall']);
const TIER_NAMES={silver:'실버',gold:'골드',prismatic:'자수정',transcendent:'초월'};

// Every skill, spell and augment as a card: {id, section, kind, name, group,
// meta, description, fx (preview spec), tier?, requires?, requiresAll?}.
function abilityTiming(ability){
  if(!ability)return '';
  return [
    ability.duration>0?`지속시간 ${ability.duration/1000}초`:'',
    ability.cooldown>0?`재사용 대기시간 ${ability.cooldown/1000}초`:''
  ].filter(Boolean).join(' · ');
}

function catalog(r,options={}){
  const includePreviews=options.includePreviews!==false;
  const abilities=r.SKILLS.concat(r.SPELLS);
  const abilityName=id=>(abilities.find(s=>s.id===id)||{}).name||id;
  const augmentName=id=>(r.AUGMENTS.find(a=>a.id===id)||{}).name||id;
  // Expansion skills use their real fx data (with an exclusive augment's patch
  // applied); the original 16 use the sketches above.
  const spec=(id,owned)=>r.specFor(id,owned||[])||ORIGINAL[id]||null;
  const previewOf=(a,needs)=>{
    if(COMBAT_PREVIEWS.has(a.id))return {previewSkill:a.id,fx:{combatAugment:a.id,vals:a.vals,fx:[]}};
    if(WALL_PREVIEWS.has(a.id)) {
      const wall=spec('swordWall',[a.id]).fx.find(f=>f.t==='wall');
      return {previewSkill:'swordWall',fx:{wallAugment:a.id,wall,vals:a.vals,fx:[]}};
    }
    if(a.id==='top')return {previewSkill:'top',fx:{top:true,fx:[]}};
    if(a.id==='aftershock')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(O({look:'outline',r:170,delay:600}),O({look:'outline',r:170,delay:1200}))}};
    const slamR=(r.SPELLS.find(x=>x.id==='slam')||{}).radius,sv=a.vals||{};
    if(a.id==='reverseEcho')return {previewSkill:'reverse',fx:Object.assign({},ORIGINAL.reverse,{fx:[O({look:'reverseEcho',r:r.PLAYER_BASE.swLength+r.PLAYER_BASE.r,delay:ORIGINAL.reverse.spin[1]+sv.delayMs,every:sv.spinMs,ticks:sv.turns,last:sv.spinMs*sv.turns+200,power:r.SKILLS.find(x=>x.id==='reverse').damageScale*sv.power})]})};
    if(a.id==='reverseGale')return {previewSkill:'reverse',fx:Object.assign({},ORIGINAL.reverse,{fx:[O({look:'gale',r:Math.round(r.PLAYER_BASE.swLength*sv.radiusScale),delay:ORIGINAL.reverse.spin[1],every:sv.tickMs,ticks:sv.ticks,power:sv.power,tag:'gale'})]})};
    if(a.id==='sawNest'){
      const base=spec('sawThrow',[a.id]);
      return {previewSkill:'sawThrow',fx:Object.assign({},base,{fx:base.fx.map(f=>f.tag==='saw'?Object.assign({},f,{r:Math.round(f.r*sv.sizeScale),power:f.power*sv.powerScale}):f)})};
    }
    if(a.id==='crackedEarth')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(O({look:'crackedEarth',r:sv.radius,power:0,last:sv.durationMs,tag:'crack'}))}};
    if(a.id==='slamFreeze')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(O({look:'freezeWave',r:slamR,power:0,status:{root:sv.rootMs,slow:[sv.slow,sv.slowMs]},tag:'freeze'}))}};
    if(a.id==='quakeLine')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(Array.from({length:sv.count},(_,i)=>O({look:'quakeLine',at:'point',off:(i+1)*sv.step,r:sv.radius,delay:(i+1)*sv.delayStepMs,power:sv.power})))}};
    if(a.id==='reboundSlam')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(O({look:'reboundSlam',r:sv.radius,delay:sv.delayMs,power:sv.power}))}};
    if(a.id==='fallingSlamBlades')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(Array.from({length:sv.count},(_,i)=>O({look:'meteor',at:'self',side:(i-(sv.count-1)/2)*sv.areaRadius*.7,r:sv.radius,delay:sv.delayMs,power:sv.power,warn:true,tag:'meteor'})))}};
    if(a.id==='wideSlam')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.map(f=>Object.assign({},f,{r:Math.round(f.r*(1+sv.radius))}))}};
    if(a.id==='doubleTremor')return {previewSkill:'slam',fx:{fx:ORIGINAL.slam.fx.concat(O({look:'doubleTremor',r:Math.round(slamR*sv.radiusScale),delay:sv.delayMs,power:sv.power,warn:true}))}};
    if(a.id==='chargedSlam')return {previewSkill:'slam',fx:{fx:[O({look:'outline',r:Math.round(slamR*sv.radiusScale),delay:sv.chargeMs,status:{slow:[.5,3000]}})]}};
    if(a.id==='crossBurst'||a.id==='crossNeedleBurst'){
      const base=spec('crossScar'),at={at:'nearestPoint',range:460,off:160};
      const extra=a.id==='crossBurst'?[Object.assign({t:'hit',look:'crossBurst',shape:'circle',r:sv.radius,power:sv.power,delay:100},at)]
        :Array.from({length:sv.count},(_,i)=>Object.assign({t:'hit',look:'needleRain',shape:'line',len:sv.len,w:sv.width,power:sv.power,angle:i*Math.PI*2/sv.count},at));
      return {previewSkill:'crossScar',fx:Object.assign({},base,{fx:base.fx.concat(extra)})};
    }
    if(a.id==='needleDownpour'){
      const base=spec('needleRain');
      const total=base.fx.length+(sv.extraNeedles||0);
      return {previewSkill:'needleRain',fx:Object.assign({},base,{fx:Array.from({length:total},(_,i)=>O({look:'needleDownpour',at:'point',off:200+Math.floor(i/4)*90,side:(i%4-1.5)*100,r:sv.radius,delay:sv.delayMs+i*sv.staggerMs,power:sv.power,warn:true,tag:'needleDownpour'}))})};
    }
    if(a.id==='iaidoBlink'){
      const base=spec('iaido'),cut=base.fx[0];
      return {previewSkill:'iaido',fx:Object.assign({},base,{
        move:{kind:'blink',dist:cut.len,delay:cut.delay},
        fx:[Object.assign({},cut,{at:'origin'}),O({look:'iaido',at:'dest',r:sv.radius,delay:cut.delay,power:sv.power,push:sv.push,tag:'iaidoBlink'})]
      })};
    }
    if(a.id==='iaidoChain'){
      const base=spec('iaido'),cut=base.fx[0];
      return {previewSkill:'iaido',fx:Object.assign({},base,{fx:base.fx.concat(L({look:'iaido',len:cut.len,w:cut.w,delay:cut.delay+700,power:cut.power*sv.powerScale,tag:'iaidoChain'}))})};
    }
    if(a.id==='sawReturn'||a.id==='sawRoll'||a.id==='sawRecallSlide'){
      const base=spec('sawThrow',[a.id]),end=2450;
      const extra=a.id==='sawReturn'?L({look:'sawThrow',at:'point',off:300,angle:Math.PI,len:300,w:sv.width,delay:end,power:sv.power})
        :a.id==='sawRoll'?O({look:'sawThrow',at:'point',off:300,r:70,delay:end,every:sv.everyMs,ticks:3,last:sv.durationMs,power:sv.power,tag:'sawRoll'})
          :O({look:'sawThrow',at:'point',off:150,r:70,delay:end,every:sv.everyMs,ticks:3,last:sv.durationMs,power:sv.power,tag:'sawRecall'});
      return {previewSkill:'sawThrow',fx:Object.assign({},base,{fx:base.fx.concat(extra)})};
    }
    if(a.id==='cyclone')return {previewSkill:'reverse',fx:Object.assign({},ORIGINAL.reverse,{cyclone:sv.lengthBonus})};
    if(a.id==='mirrorDash')return {previewSkill:'blink',fx:Object.assign({},ORIGINAL.blink,{mirrorClone:true})};
    if(a.id==='xD01')return {previewSkill:'blink',fx:Object.assign({},ORIGINAL.blink,{fx:[{t:'hit',look:'blink',shape:'circle',at:'origin',r:110,ticks:5,every:200,power:1,last:1000,tag:'fold'}]})};
    if(a.id==='xR02')return {previewSkill:'turret',fx:Object.assign({},ORIGINAL.turret,{fx:[{t:'hit',look:'turret',shape:'line',at:'point',off:160,angle:Math.PI,len:160,w:70,delay:900,last:300}]})};
    if(a.id==='fixedGiantBlade')return {previewSkill:'giant',fx:Object.assign({},ORIGINAL.giant,{fx:[L({look:'plain',len:230,w:60,ticks:4,every:250,last:1000,power:.23})]})};
    if(a.id==='twinBladeMerge')return {previewSkill:'twinBlade',fx:{length:[1.7,3000],fx:[]}};
    if(a.id==='echoArt'||a.id==='timeSplitter'){
      const base=spec('crossScar');
      return {previewSkill:'crossScar',fx:Object.assign({},base,{fx:base.fx.concat(base.fx.map(f=>Object.assign({},f,{delay:(f.delay||0)+600,echo:a.id,echoLead:true})))})};
    }
    if(a.id==='frostMail')return {previewSkill:'frostMail',fx:{fx:[{t:'shield',pct:.12,ms:3000},O({look:'frostMail',r:150,last:3000,power:0,status:{slow:[.65,600]}})]}};
    if(a.id==='bloodSeal')return {previewSkill:'bloodSeal',fx:{fx:[O({look:'bloodSeal',at:'nearest',r:30,tag:'seal'})]}};
    if(a.id==='thornBastion')return {previewSkill:'thornBastion',fx:{thornBastion:true,fx:[]}};
    if(a.id==='orbVolley')return {previewSkill:'orbVolley',fx:{orbVolley:true,orbCount:r.AUGMENT_VALS.orbPrism.count,orbRegen:sv.regenMs,fx:[]}};
    if(a.id==='critConversion')return {previewSkill:'critEdge',fx:Object.assign({},spec('critEdge'),{critConversion:true})};
    if(a.id==='untouchable')return {previewSkill:null,fx:{untouchable:true,fx:[]}};
    // Former skills now sold as augments carry their own sketch, drawn on top
    // of the skill they ride on (dash, turret, boomerang…) when there is one.
    if(a.preview){
      const host=needs.length?spec(needs[0]):null;
      if(!host)return {previewSkill:a.id,fx:a.preview};
      return {previewSkill:a.id,fx:Object.assign({},host,a.preview.blades?{blades:a.preview.blades}:{},{fx:(host.fx||[]).concat(a.preview.fx||[])})};
    }
    if(a.id==='workshopHeart')return {previewSkill:null,fx:{blades:{count:2,r:110,ms:3000,speed:1.6,doll:true},fx:[]}};
    if(a.id==='causalKnot')return {previewSkill:null,fx:{causalGhost:true,fx:[]}};
    return {previewSkill:needs[0],fx:needs.length?Object.assign({},spec(needs[0],[a.id]),a.id==='xQ01'?{classicReverse:true,spin:[-20/3,600]}:{}):null};
  };
  const skill=(s,kind,section)=>({id:s.id,section,kind,name:s.name,group:kind,fx:includePreviews?spec(s.id):undefined,
    timing:abilityTiming(s),meta:s.charges?`충전 ${s.charges}회`:'',description:s.description});
  return r.SKILLS.map(s=>skill(s,'스킬','skill'))
    .concat(r.SPELLS.map(s=>skill(s,'주문','spell')))
    .concat(r.AUGMENTS.filter(a=>!a.tutorialOnly&&!r.RETIRED.has(a.id)).map(a=>{
      const needs=[].concat(a.requiresAll||a.requires||[]);
      const pv=includePreviews?previewOf(a,needs):{};
      return {id:a.id,section:'augment',kind:'증강',name:a.name,tier:a.tier,
        timing:a.learn?abilityTiming(r.SKILLS.find(s=>s.id===a.learn)):'',
        maxStack:r.stackMax(a),synergies:r.synergiesOf(a.id),
        requires:needs,requiresAll:!!a.requiresAll,previewSkill:pv.previewSkill,
        fx:pv.fx,
        group:TIER_NAMES[a.tier]+' 증강',
        meta:[a.code,a.requiresAll?'필요: '+a.requiresAll.map(abilityName).join(' + '):a.requires?'필요: '+[].concat(a.requires).map(abilityName).join(' 또는 '):'',a.needsAugment?'필요: '+[].concat(a.needsAugment).map(augmentName).concat((a.orKit||[]).map(abilityName)).join(' 또는 '):'',a.needsAll?'필요: '+a.needsAll.map((id,i,list)=>{const n=augmentName(id);return i<list.length-1?n+((n.charCodeAt(n.length-1)-0xAC00)%28?'과':'와'):n;}).join(' ')+' 보유':''].filter(Boolean).join(' · '),
        description:a.description};
    }));
}
module.exports={ORIGINAL,TIER_NAMES,abilityTiming,catalog};
