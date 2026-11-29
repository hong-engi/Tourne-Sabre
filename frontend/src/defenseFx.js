const {specFor}=require('./gameRules');

export function absorbLabDamage(player,damage,now){
  const shield=player.shieldUntil>now?player.shield||0:0;
  // The hit that breaks a shield is absorbed whole.
  const absorbed=shield>0?damage:0;
  player.shield=Math.max(0,shield-damage);
  return {damage:damage-absorbed,shieldBroken:shield>0&&player.shield===0};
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
    const effects=(spec.fx||[]).filter(f=>['guard','parry','shield','record','undying'].includes(f.t)&&now-at<(f.ms||0));
    if(!effects.length)continue;
    const parry=effects.some(f=>f.t==='parry');
    result.push({id,age:now-at,parry,label:parry?'받아치기 · 반격 준비':effects.some(f=>f.t==='guard')?'피해 감소':spec.name,
      left:Math.max(...effects.map(f=>f.ms))-(now-at)});
  }
  return result;
}

export function drawDefenseFx(ctx,player,now,reduced){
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
