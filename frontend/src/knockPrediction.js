// Instant enemy-contact knockback. The server still decides every contact,
// but its knockback arrives a tick plus a round trip later. The client applies
// the same knockback the moment it touches an enemy locally, then skips the
// matching server knockback (tagged with the enemy id) so it is not doubled.
const {contactKnockback,isDashing}=require('./bodyPhysics');
const {modifiers}=require('./gameRules');

// How long a local prediction waits for the server's matching knockback.
const PREDICT_WINDOW_MS=700;
// A server knockback that landed first blocks predicting the same enemy.
const SERVER_FIRST_MS=450;
// Contact jitter on the same enemy does not re-trigger a prediction.
const REPEAT_MS=250;

function knockState(player){
  if(!player.knock)player.knock={touching:new Set(),pending:[],server:new Map(),last:new Map()};
  return player.knock;
}
function prune(state,now){
  state.pending=state.pending.filter(p=>now-p.at<PREDICT_WINDOW_MS);
  for(const [src,at] of state.server)if(now-at>=SERVER_FIRST_MS)state.server.delete(src);
  for(const [src,at] of state.last)if(now-at>=REPEAT_MS)state.last.delete(src);
}

// contacts: [{row,nx,ny}] from predictPlayer. Returns true when a knockback
// was predicted this frame (the caller sends its position right away).
export function predictContactKnocks(player,contacts,now,{paused=false}={}){
  const state=knockState(player);
  prune(state,now);
  const touching=new Set();
  let predicted=false;
  const {own,contactGap,contactKnockback:knockbackScale}=modifiers(player.augments);
  const giantUntil=player.skills?.until?.giant||0;
  const pinned=own.anchorWeight
    ||(own.hardShell&&player.shield>0)
    ||(own.ironStance&&player.cleansing)
    ||(own.heavySteps&&now<giantUntil);
  for(const {row,nx,ny} of contacts||[]){
    if(!row||!row.type||!(row.hp>0))continue; // other players never knock back
    const src=String(row.id);
    touching.add(src);
    if(state.touching.has(src)||paused)continue;
    if(row.passThrough||(row.type==='bomber'&&row.phase==='fuse'))continue;
    if(contactGap>0&&!isDashing(row))continue;
    if(pinned||(own.colossusDescent&&row.tier!=='boss'))continue;
    if(state.server.has(src)||state.last.has(src))continue;
    const {dvx,dvy}=contactKnockback(row,nx,ny);
    const scale=knockbackScale??1;
    player.speed.x+=dvx*scale/30;player.speed.y+=dvy*scale/30;
    state.pending.push({src,at:now});
    state.last.set(src,now);
    predicted=true;
  }
  state.touching=touching;
  return predicted;
}

// Called for each new server ledger. Returns the part of the ledger's velocity
// change that was already applied by a local prediction.
export function reconcileServerKnocks(player,hits,fromSeq,toSeq,now){
  const state=knockState(player);
  prune(state,now);
  let dvx=0,dvy=0;
  for(const hit of hits||[]){
    if(!(hit.seq>fromSeq&&hit.seq<=toSeq))continue;
    const src=String(hit.src);
    const i=state.pending.findIndex(p=>p.src===src);
    if(i>=0){
      state.pending.splice(i,1);
      dvx+=hit.dvx||0;dvy+=hit.dvy||0;
    }else{
      state.server.set(src,now);
    }
  }
  return {dvx,dvy};
}

export function clearKnockPrediction(player){
  if(player)player.knock=null;
}
