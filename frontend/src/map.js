import axios from 'axios';
import {MotionBuffer} from './motion';
import {API_ORIGIN} from './apiConfig';
import {reconcileServerKnocks,clearKnockPrediction} from './knockPrediction';
const {modifiers,stats,hpCap,easyOn,learnedSkills,setExtras}=require('./gameRules');
const api=axios.create({baseURL:`${API_ORIGIN}/map`,timeout:3000});

const r2=v=>typeof v==='number'&&!Number.isInteger(v)?Math.round(v*100)/100:v;

export function compactPlayerSync(player){
  const cs={};
  if(player.combatState){
    for(const [k,v] of Object.entries(player.combatState)){
      if(v!==false&&v!=null)cs[k]=v;
    }
  }
  return {
    id:player.id,
    pos:{x:r2(player.pos.x),y:r2(player.pos.y)},
    speed:{x:r2(player.speed.x),y:r2(player.speed.y)},
    impactIntent:player.impactIntent?{x:r2(player.impactIntent.x),y:r2(player.impactIntent.y)}:undefined,
    sw_angle:r2(player.sw_angle),
    sw_r:r2(player.sw_r),
    sw_w:r2(player.sw_w),
    sw_h:r2(player.sw_h),
    sw_speed:r2(player.sw_speed),
    combatState:cs,
    augmentMenuOpen:!!(player.augmentMenuOpen||player.manualPaused),
    xp:player.xp,
    physicsAck:player.physicsAck,
  };
}

function compactPlayerJoin(player){
  return {
    id:player.id,
    name:player.name,
    pos:{x:player.pos.x,y:player.pos.y},
    speed:{x:player.speed.x,y:player.speed.y},
    r:player.r,
    sw_angle:player.sw_angle,
    sw_r:player.sw_r,
    sw_w:player.sw_w,
    sw_h:player.sw_h,
    sw_speed:player.sw_speed,
    hp:player.hp,
    hpmax:player.hpmax,
    xp:player.xp,
    lv:player.lv,
    color:player.color,
    spells:player.spells,
    loadout:player.loadout,
    mode:player.mode||'pve',
    easy:!!player.easy,
  };
}

export function isSwordsaintWave(shot){
  // On older servers only the duelist's radius distinguishes the two waves.
  return shot.kind==='sabreWave'&&!(shot.red??(shot.r===11));
}

// Shots fly straight at a constant speed, so the client moves them itself.
// The server only says when one appears, turns (a parry) or disappears; a
// known shot keeps its own smooth path unless it drifted far from the server.
export function mergeShots(previous,rows,at,retainMs=0){
  const known=new Map((previous.list||[]).map(s=>[s.id,s]));
  const seen=new Set();
  const list=rows.map(row=>{
    seen.add(row.id);
    const old=known.get(row.id);
    if(isSwordsaintWave(row))row={...row,firstSeenAt:old?.firstSeenAt??at};
    // The server holds shots still while the room is paused (augment choice).
    // Two polls can land in one server tick, so only a position unchanged
    // for 150ms counts as paused.
    if(old&&row.x===old.sx&&row.y===old.sy){
      if(old.frozen||at-old.st<150)return old.endedAt?{...old,endedAt:undefined}:old;
      return {...row,sx:row.x,sy:row.y,st:old.st,t:at,frozen:true};
    }
    if(old&&!old.frozen&&old.owner===row.owner&&old.vx===row.vx&&old.vy===row.vy){
      const t=(at-old.t)/1000,drift=Math.hypot(old.x+old.vx*t-row.x,old.y+old.vy*t-row.y);
      if(drift<40)return {...old,sx:row.x,sy:row.y,st:at,endedAt:undefined};
    }
    if(old&&!old.frozen&&old.owner===row.owner){
      const cur=shotAt(old,at);
      if(Math.hypot(cur.x-row.x,cur.y-row.y)<90){
        return {...row,sx:row.x,sy:row.y,st:at,t:at,bx:cur.x,by:cur.y,bvx:old.vx,bvy:old.vy,bt:at};
      }
    }
    return {...row,sx:row.x,sy:row.y,st:at,t:at};
  });
  if(retainMs>0){
    for(const old of previous.list||[]){
      if(seen.has(old.id))continue;
      const endedAt=old.endedAt??at;
      if(at-endedAt<retainMs)list.push({...old,endedAt});
    }
  }
  return {list,at};
}
// Where a shot is at a given performance.now() time.
export function shotAt(shot,time){
  if(shot.frozen)return {x:shot.x,y:shot.y};
  const t=Math.max(0,(time-shot.t)/1000);
  const nx=shot.x+shot.vx*t,ny=shot.y+shot.vy*t;
  if(shot.bt!=null){
    const dt=Math.max(0,(time-shot.bt)/1000),k=Math.min(1,dt/0.055);
    if(k<1){
      const ox=shot.bx+shot.bvx*dt,oy=shot.by+shot.bvy*dt;
      return {x:ox+(nx-ox)*k,y:oy+(ny-oy)*k};
    }
  }
  return {x:nx,y:ny};
}

class MapState {
  constructor(){
    this.itemList=[];this.itemById=new Map();this.orbs=[];this.orbsAt=0;this.pendingOrbs=new Set();this.pendingOrbAwards=[];this.playerList=[];this.enemyList=[];this.pendingItems=new Set();
    this.syncPending=false;this.attackPending=false;this.nextSync=0;this.nextAttack=0;this.lastSyncAt=-Infinity;this.urgentSync=false;
    this.enemyMotion=new MotionBuffer(60);this.playerMotion=new MotionBuffer();
    this.enemyPending=false;this.nextEnemy=0;this.nextItems=0;
    this.projectiles={list:[],at:0};this.threat={level:1,elapsed:0};this.bossRing=null;this.seenBlasts=new Set();this.hazards={list:[],at:0};this.skillZones={list:[],walls:[],decoys:[],at:0};
    this.socket=null;this.activePlayer=null;this.clockOffset=0;
  }
  serverNow(){
    return Date.now()+(this.clockOffset||0);
  }
  reset(){
    this.nextSync=0;this.nextAttack=0;this.enemyList=[];this.orbs=[];this.orbsAt=0;this.pendingOrbs.clear();this.pendingOrbAwards=[];this.enemyMotion.clear();this.playerMotion.clear();this.nextEnemy=0;this.nextItems=0;
    this.projectiles={list:[],at:0};this.threat={level:1,elapsed:0};this.bossRing=null;this.seenBlasts.clear();this.hazards={list:[],at:0};this.skillZones={list:[],walls:[],decoys:[],at:0};
    this.attackPending=false;this.syncPending=false;this.enemyPending=false;
  }
  setActivePlayer(player){
    this.activePlayer=player||null;
  }
  applyItemList(rows){
    this.itemList=Array.isArray(rows)?rows:[];
    this.itemById=new Map();
    for(const row of this.itemList)this.itemById.set(row._id,row);
  }
  applyItemPatch(rows){
    if(!Array.isArray(rows))return;
    for(const row of rows){
      if(!row||!row._id)continue;
      const existing=this.itemById.get(row._id);
      if(existing){
        Object.assign(existing,row);
      }else{
        this.itemList.push(row);
        this.itemById.set(row._id,row);
      }
    }
  }
  applyArenaState(data,at=performance.now()){
    if(!data)return;
    const payload=Array.isArray(data)?{enemies:data}:data;
    this.enemyList=payload.enemies||[];
    this.enemyMotion.push(this.enemyList,at,payload.t);
    if(Array.isArray(payload.players)){
      this.playerList=payload.players;
      this.playerMotion.push(payload.players.map(p=>({...p,vx:p.vx*30,vy:p.vy*30})),at,payload.t);
    }
    const player=this.activePlayer;
    if(player){
      if(payload.me&&payload.me._id===player.id){
        this.applyRecord(player,payload.me);
      }else if(player.hp>0){
        this.applyPhysics(player,payload.physics?.[player.id]);
      }
    }
    this.projectiles=mergeShots(this.projectiles,payload.projectiles||[],at,this.enemyMotion.delay);
    if(payload.threat)this.threat={...payload.threat,at};
    this.hazards={list:payload.hazards||[],at};
    this.bossRing=payload.bossRing||null;
    this.skillZones={list:payload.skillZones||[],walls:payload.walls||[],decoys:payload.decoys||[],at};
    // Keep the client-side position of orbs already being pulled toward the player.
    const pulled=new Map();
    for(const o of this.orbs)if(o.pulled)pulled.set(o.id,o);
    this.orbs=Array.isArray(payload.orbs)?payload.orbs:[];
    this.orbsAt=at;
    if(pulled.size)for(const o of this.orbs){const prev=pulled.get(o.id);if(prev){o.x=prev.x;o.y=prev.y;o.pulled=true;o.pullSpeed=prev.pullSpeed;if(prev.homing)o.homing=true;}}
    if(this.pendingOrbs.size){
      const live=new Set(this.orbs.map(o=>o.id));
      for(const id of this.pendingOrbs)if(!live.has(id))this.pendingOrbs.delete(id);
    }
    for(const blast of payload.blasts||[]){
      if(this.seenBlasts.has(blast.id))continue;
      this.seenBlasts.add(blast.id);this.onBlast?.(blast);
    }
    if(this.seenBlasts.size>200)this.seenBlasts=new Set([...this.seenBlasts].slice(-50));
  }
  attachSocket(socket){
    if(this.socket===socket)return;
    this.socket=socket;
    if(!socket)return;
    socket.on('items:init',rows=>this.applyItemList(rows));
    socket.on('items:patch',rows=>this.applyItemPatch(rows));
    socket.on('orb:award',award=>{if(award&&award.xp)this.pendingOrbAwards.push(award);});
    socket.on('arena:state',data=>this.applyArenaState(data,performance.now()));
    socket.on('arena:me',row=>{
      if(this.activePlayer&&row&&row._id===this.activePlayer.id)this.applyRecord(this.activePlayer,row);
    });
    socket.on('player:record',row=>{
      if(this.activePlayer&&row&&row._id===this.activePlayer.id)this.applyRecord(this.activePlayer,row);
    });
    socket.on('connect',()=>{
      const player=this.activePlayer;
      // After a reconnect, reclaim our player; rejoin if the server lost it.
      if(player)socket.emit('newplayer',player.id,res=>{if(res&&res.known===false)this.rejoin(player);});
      if(!this.itemList.length)socket.emit('items:sync',rows=>this.applyItemList(rows));
    });
    socket.on('player:missing',()=>{if(this.activePlayer)this.rejoin(this.activePlayer);});
  }
  // Re-register a living player the server no longer knows (server restart,
  // dropped connection), keeping its level, health and augments.
  async rejoin(player){
    if(this.rejoining||!player||player.hp<=0||!this.hasLiveSocket())return;
    this.rejoining=true;
    try{
      const res=await this.emitWithAck('player:join',{...compactPlayerJoin(player),augments:[...(player.augments||[])],bonusAugments:player.bonusAugments||0,focusedSkill:player.focusedSkill,rejoin:true});
      if(res&&res.ok&&this.activePlayer===player){
        this.playerList=res.players||this.playerList;
        if(res.player)this.applyRecord(player,res.player);
      }
    }catch(err){console.warn('Rejoin:',err.message);}
    finally{this.rejoining=false;}
  }
  // True when another living player shares the arena: the augment picker
  // then must not pause the game (PvP).
  // Only PvP shares its arena. Every PvE player has their own arena, so other
  // players online (e.g. in the REST fallback's global list) never lift the pause.
  sharedArena(){
    return !!(this.activePlayer&&this.activePlayer.mode==='pvp');
  }
  hasLiveSocket(){
    return !!(this.socket&&this.socket.connected);
  }
  emitWithAck(event,payload,timeoutMs=3000){
    return new Promise((resolve,reject)=>{
      if(!this.hasLiveSocket())return reject(new Error('Socket disconnected'));
      let settled=false;
      const timer=setTimeout(()=>{
        if(settled)return;
        settled=true;
        reject(new Error(`${event} timeout`));
      },timeoutMs);
      this.socket.emit(event,payload,response=>{
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        resolve(response);
      });
    });
  }
  // Server knockback is a cumulative ledger; apply only what is not acked yet.
  applyPhysics(player,ledger){
    const ack=player.physicsAck||{seq:0,x:0,y:0,vx:0,vy:0};
    if(!ledger||(ledger.seq||0)<=ack.seq)return;
    const dx=(ledger.x||0)-ack.x,dy=(ledger.y||0)-ack.y;
    let dvx=(ledger.vx||0)-ack.vx,dvy=(ledger.vy||0)-ack.vy;
    // Knockbacks the client already predicted at the moment of contact.
    const predicted=reconcileServerKnocks(player,ledger.hits,ack.seq,ledger.seq||0,performance.now());
    dvx-=predicted.dvx;dvy-=predicted.dvy;
    player.pos.x+=dx;player.pos.y+=dy;player.speed.x+=dvx/30;player.speed.y+=dvy/30;
    player.physicsAck={seq:ledger.seq,x:ledger.x||0,y:ledger.y||0,vx:ledger.vx||0,vy:ledger.vy||0};
  }
  applyRecord(player,row){
    this.applyPhysics(player,{seq:row.physicsSeq,x:row.physicsX,y:row.physicsY,vx:row.physicsVx,vy:row.physicsVy,hits:row.physicsHits});
    if((row.augments||[]).length>=(player.augments||[]).length){
      const previousMax=modifiers(player.augments).thrustCharges;
      player.augments=row.augments||[];
      player.loadout=row.loadout??learnedSkills(player.loadout,player.augments);
      if (row.spells) player.spells=row.spells;
      if (row.focusedSkill!==undefined) player.focusedSkill=row.focusedSkill;
      player.augmentOffer=row.augmentOffer||null;
      const max=modifiers(player.augments).thrustCharges;
      if(player.skills&&max!==previousMax)player.skills.charges=Math.min(max,player.skills.charges+Math.max(0,max-previousMax));
    }
    player.skipped=row.skipped||0;
    player.lostAugments=row.lostAugments||[];
    setExtras(player.augments,{skipped:player.skipped,lost:player.lostAugments});
    if(row.easy!==undefined)player.easy=!!row.easy;
    if(row.mode)player.mode=row.mode;
    const nextHpmax=stats(player.lv,player.augments,easyOn(player),player.mode==='pvp').hpmax;
    // If an in-flight server snapshot predates a local level-up, preserve the
    // level-up HP gain so the UI does not flash a phantom hurt effect.
    const pendingLevelGain=row.hp>0&&row.lv&&row.lv<player.lv?Math.max(0,nextHpmax-(row.hpmax||nextHpmax))+Math.round(nextHpmax*.1)*(player.lv-row.lv):0;
    player.hp=row.hp>0?Math.min(hpCap(nextHpmax,player.augments),row.hp+pendingLevelGain):row.hp;
    player.shield=row.shieldUntil>this.serverNow()?row.shield:0;
    // Keep the expiry on the local clock so the bubble disappears on time even when no new record arrives.
    player.shieldEndsAt=player.shield>0?performance.now()+(row.shieldUntil-this.serverNow()):0;
    player.reviveUsed=row.reviveUsed;player.invulnerableUntil=row.invulnerableUntil;
    if(row.shieldBreakAt>(player.shieldBreakAt||0))player.shieldBreakAt=row.shieldBreakAt;
    player.hpmax=nextHpmax;
    const previousBonus=player.bonusAugments||0;
    player.bonusAugments=Math.max(previousBonus,Number(row.bonusAugments)||0);
    if(player.bonusAugments>previousBonus&&player.mode!=='pvp')player.augmentMenuAt=performance.now()+800;
    if(row.mode){
      if(row.mode!==player.mode)player.debuffs=null;
      player.mode=row.mode;
      if(row.mode==='pvp'){player.augmentMenuOpen=false;player.manualPaused=false;player.augmentPaused=false;}
    }
    player.stealthUntil=row.stealthUntil||0;
    player.stealthOrigin=row.stealthOrigin||null;
    player.pveCooldownUntil=row.pveCooldownUntil||0;
    player.pveFreeUntil=row.pveFreeUntil||0;
    player.bossBuffUntil=row.bossBuffUntil||0;
    player.poisonUntil=row.poisonUntil||0;
    player.slowUntil=row.slowUntil||0;
    player.slowFactor=row.slowFactor||1;
    if(row.debuffs!==undefined)player.debuffs=row.debuffs;
  }
  async addPlayer(player){
    this.activePlayer=player;
    if(this.hasLiveSocket()){
      const res=await this.emitWithAck('player:join',compactPlayerJoin(player));
      if(!res||!res.ok)throw new Error((res&&res.error)||'Failed to join arena');
      if(Number.isFinite(res.serverTime))this.clockOffset=res.serverTime-Date.now();
      this.playerList=res.players||[];
      if(Array.isArray(res.items))this.applyItemList(res.items);
      if(res.player)this.applyRecord(player,res.player);
      return;
    }
    const {data:row}=await api.post('/player/add',compactPlayerJoin(player));
    if (row) this.applyRecord(player,row);
    this.playerList=(await api.get('/player')).data;
    if(!this.itemList.length)this.applyItemList((await api.get('/item')).data);
  }
  async switchMode(player,targetMode){
    if(!this.hasLiveSocket())throw new Error('소켓이 연결되어 있지 않습니다.');
    const res=await this.emitWithAck('mode:switch',{id:player.id,mode:targetMode});
    if(!res||!res.ok)throw new Error((res&&res.error)||'모드 전환에 실패했습니다.');
    if(Number.isFinite(res.serverTime))this.clockOffset=res.serverTime-Date.now();
    this.enemyList=[];this.enemyMotion.clear();this.playerMotion.clear();
    this.projectiles={list:[],at:0};this.hazards={list:[],at:0};
    this.skillZones={list:[],walls:[],decoys:[],at:0};
    if(res.pos){player.pos.x=res.pos.x;player.pos.y=res.pos.y;}
    player.speed.x=0;player.speed.y=0;
    player.physicsAck={seq:res.player?.physicsSeq||0,x:0,y:0,vx:0,vy:0};
    clearKnockPrediction(player);
    if(res.player)this.applyRecord(player,res.player);
    return res.player;
  }
  async chooseAugment(player,augment){
    if(this.hasLiveSocket()){
      const res=await this.emitWithAck('augment:choose',{id:player.id,augment,player:compactPlayerSync(player)});
      if(!res||!res.ok)throw new Error((res&&res.error)||'Augment failed');
      if(res.row)this.applyRecord(player,res.row);
      return res.row;
    }
    await api.post('/player/update',compactPlayerSync(player));
    const row=(await api.post('/augment',{id:player.id,augment})).data;
    this.applyRecord(player,row);return row;
  }
  async castSpell(player,spell){
    if(this.hasLiveSocket()){
      const res=await this.emitWithAck('player:spell',{id:player.id,spell});
      if(!res||!res.ok)throw new Error((res&&res.error)||'Spell failed');
      if(res.row)this.applyRecord(player,res.row);
      return res.row;
    }
    const row=(await api.post(`/player/${player.id}/spell`,{spell})).data;
    if(row)this.applyRecord(player,row);return row;
  }
  async debugBoss(player,boss){
    return (await api.post(`/player/${player.id}/debug/boss`,{boss})).data;
  }
  async sendMemo(player,text,ctx,screenshot){
    return (await api.post(`/player/${player.id}/memo`,screenshot?{text,ctx,screenshot}:{text,ctx})).data;
  }
  async rerollAugment(player,index){
    if(this.hasLiveSocket()){
      const res=await this.emitWithAck('augment:reroll',{id:player.id,index});
      if(!res||!res.ok)throw new Error((res&&res.error)||'Reroll failed');
      if(res.row)this.applyRecord(player,res.row);
      return res.row;
    }
    const row=(await api.post('/augment/reroll',{id:player.id,index})).data;
    this.applyRecord(player,row);return row;
  }
  // Server time of the enemies drawn right now; the server checks enemy
  // blades against this player where they were on screen.
  viewStamp(){
    const t=this.enemyMotion.stampAt?this.enemyMotion.stampAt(performance.now()):undefined;
    return Number.isFinite(t)?Math.round(t):undefined;
  }
  sync(player,now){
    this.activePlayer=player;
    // Fast path: stream player state over WebSocket; arena/player/item updates
    // are pushed directly by the server with zero HTTP polling.
    if(this.hasLiveSocket()){
      // A predicted contact or a sharp turn goes out at once instead of
      // waiting for the next 50ms slot (at most once per ~frame).
      if(now>=this.nextSync||(this.urgentSync&&now-this.lastSyncAt>=16)){
        this.nextSync=now+50;this.lastSyncAt=now;this.urgentSync=false;
        this.socket.emit('player:sync',{...compactPlayerSync(player),vt:this.viewStamp()});
      }
      return;
    }
    // Fallback HTTP polling if WebSocket is unavailable.
    if(!this.enemyPending&&now>=this.nextEnemy){
      this.nextEnemy=now+50;this.enemyPending=true;
      api.get('/enemy').then(r=>this.applyArenaState(r.data,performance.now())).catch(err=>console.warn('Enemy sync:',err.message)).finally(()=>{this.enemyPending=false;});
    }
    if(this.syncPending||now<this.nextSync)return;
    this.nextSync=now+100;this.syncPending=true;
    Promise.all([
      api.post('/player/update',{...compactPlayerSync(player),vt:this.viewStamp()}).then(r=>r.data||api.get(`/player/${player.id}`).then(g=>g.data)).then(row=>{if(row)this.applyRecord(player,row);}),
      api.get('/player').then(r=>{this.playerList=r.data;this.playerMotion.push(r.data.map(p=>({...p,vx:p.vx*30,vy:p.vy*30})),performance.now());}),
      now>=this.nextItems?(this.nextItems=now+500,api.get('/item').then(r=>{this.applyItemList(r.data);})):Promise.resolve(),
    ]).catch(err=>console.warn('Arena sync:',err.message)).finally(()=>{this.syncPending=false;});
  }
  requestSync(){
    this.urgentSync=true;
  }
  attackEnemies(player,onResult,now){
    if(this.attackPending||now<this.nextAttack)return;
    const poses=(player.swordPoses||[]).splice(0),bursts=(player.skills?.bursts||[]).splice(0);
    const payload={id:player.id,pos:{x:player.pos.x,y:player.pos.y},poses,bursts};
    this.attackPending=true;
    if(this.hasLiveSocket()){
      this.nextAttack=now+50;
      this.emitWithAck('enemy:attack',payload,2500).then(result=>{
        if(player.hp>0&&result){
          if(result.record)this.applyRecord(player,result.record);
          onResult(result);
        }
      }).catch(err=>console.warn('Attack sync:',err.message)).finally(()=>{this.attackPending=false;});
      return;
    }
    this.nextAttack=now+180;
    api.post('/enemy/attack',payload).then(r=>{
      if(player.hp>0&&r.data){
        if(r.data.record)this.applyRecord(player,r.data.record);
        onResult(r.data);
      }
    }).catch(err=>console.warn('Attack sync:',err.message)).finally(()=>{this.attackPending=false;});
  }
  damage(player,dmg){
    if(this.hasLiveSocket()){
      this.socket.emit('player:damage',{id:player.id,dmg});
      return;
    }
    api.put(`/player/${player.id}/damage`,{dmg}).catch(err=>console.warn(err.message));
  }
  kill(player,reason='kill'){
    this.activePlayer=null;
    this.playerList=this.playerList.filter(p=>p._id!==player.id);
    if(this.hasLiveSocket()){
      this.socket.emit('player:kill',{id:player.id,reason});
      return Promise.resolve();
    }
    return api.delete(`/player/${player.id}/kill${reason==='quit'?'?reason=quit':''}`).catch(err=>console.warn(err.message));
  }
  collectOrb(id){
    if(!id)return;
    this.pendingOrbs.add(id);
    if(this.hasLiveSocket())this.socket.emit('orb:collect',{id});
  }
  ate(item,player){
    this.pendingItems.add(item.id);
    const row=this.itemById.get(item.id);
    if(row)Object.assign(row,{x:item.pos.x,y:item.pos.y,color:item.color,xp:item.xp,r:item.r});
    const payload={id:item.id,pos:item.pos,color:item.color,xp:item.xp,r:item.r,playerId:player.id};
    if(this.hasLiveSocket()){
      this.socket.emit('item:ate',payload);
      this.pendingItems.delete(item.id);
      return;
    }
    api.post('/item/ate',payload).catch(err=>console.warn(err.message)).finally(()=>this.pendingItems.delete(item.id));
  }
}
export const map=new MapState();
export {MapState};
