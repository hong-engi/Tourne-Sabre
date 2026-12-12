const {specFor,modifiers,AUGMENT_VALS:V}=require('./gameRules');

export function absorbLabDamage(player,damage,now){
  const expired=(player.shield||0)>0&&!(player.shieldUntil>now);
  const shield=player.shieldUntil>now?player.shield||0:0;
  // The hit that breaks a shield is absorbed whole.
  const absorbed=shield>0?damage:0;
  player.shield=Math.max(0,shield-damage);
  return {damage:damage-absorbed,shieldBroken:expired||(shield>0&&player.shield===0)};
}

// Defensive casts have no damage zone until they are hit. Draw their local
// activation immediately, including the short perfect-parry window.
export function defenseState(player,now){
  const casts=player.skills?.castAt||{};
  const result=[];
  for(const id of [...(player.loadout||[]),...(player.spells||[])]){
    const at=casts[id];
    if(at===undefined||now<at)continue;
    const spec=specFor(id,player.augments);
    if(!spec)continue;
    const effects=(spec.fx||[]).filter(f=>['guard','parry','shield','record'].includes(f.t)&&now-at<(f.ms||0));
    if(!effects.length)continue;
    const parry=effects.some(f=>f.t==='parry');
    result.push({id,age:now-at,parry,label:parry?'받아치기 · 반격 준비':effects.some(f=>f.t==='guard')?'피해 감소':spec.name,
      left:Math.max(...effects.map(f=>f.ms))-(now-at)});
  }
  return result;
}

// 미니 방패: small shields circling the knight; the server reports which are up and where they are.
function drawMiniShields(ctx,player,now,paintFx){
  const v=V.miniShield,mini=player.skills?.mini;
  if(!mini)return;
  const base=(mini.a||0)+v.turnSpeed*Math.max(0,now-mini.at)/1000;
  const count=Math.max(v.count,mini.up.length),sz=mini.sz||1;
  for(let i=0;i<count;i++){
    if(mini.up[i]===false)continue;
    const a=base+i*Math.PI*2/count,x=Math.cos(a)*((player.r||25)+v.orbit*sz),y=Math.sin(a)*((player.r||25)+v.orbit*sz);
    if(paintFx?.(ctx,'miniShieldBuckler',x,y,Math.max(20,v.radius*2*sz),0,{angle:a}))continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.beginPath();ctx.ellipse(0,0,3.5*sz,v.radius*.8*sz,0,0,Math.PI*2);
    ctx.fillStyle='#bfe9ff';ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#4f94c9';ctx.stroke();
    ctx.restore();
  }
}
// 수호의 기운: a thin icy-blue ward ring while a block is ready.
function drawWardRing(ctx,player,now,reduced,paintFx){
  const alpha=reduced?.8:.72+Math.sin(now/260)*.16;
  if(paintFx?.(ctx,'guardianAuraRing',0,0,((player.r||25)+11)*96/43,now,{reduced,alpha}))return;
  ctx.save();
  ctx.globalAlpha=reduced?.7:.55+Math.sin(now/260)*.15;
  ctx.strokeStyle='#b8ecff';ctx.lineWidth=1.5;ctx.setLineDash([6,5]);
  ctx.beginPath();ctx.arc(0,0,(player.r||25)+9,0,Math.PI*2);ctx.stroke();
  ctx.restore();
}

export function drawDefenseFx(ctx,player,now,reduced,paintFx){
  const own=modifiers(player.augments).own;
  if(own.miniShield)drawMiniShields(ctx,player,now,paintFx);
  if(own.guardianAura&&player.skills?.wardReady)drawWardRing(ctx,player,now,reduced,paintFx);
  const states=defenseState(player,now);
  states.forEach((state,i)=>{
    const r=(player.r||25)+15+i*5;
    ctx.save();
    ctx.strokeStyle=state.parry?'#fff1a0':'#9de4ff';
    ctx.fillStyle=state.parry?'#ffe9a033':'#83d5ff18';
    ctx.lineWidth=state.parry?4:2;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    if(!reduced&&state.age<220){
      ctx.globalAlpha=1-state.age/220;
      ctx.beginPath();ctx.arc(0,0,r+state.age*.07,0,Math.PI*2);ctx.stroke();
      ctx.globalAlpha=1;
    }
    // No text: the counter window shows as four bright blade glints circling.
    if(state.parry){
      const turn=reduced?0:state.age/120;
      ctx.lineWidth=3;ctx.strokeStyle='#fffbe0';
      for(let k=0;k<4;k++){const a=turn+k*Math.PI/2;ctx.beginPath();ctx.arc(0,0,r+6,a-.25,a+.25);ctx.stroke();}
    }
    ctx.restore();
  });
}
