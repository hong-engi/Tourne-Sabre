import axios from 'axios';
import {MotionBuffer} from './motion';
import {API_ORIGIN} from './apiConfig';
import {reconcileServerKnocks} from './knockPrediction';
const {modifiers,stats,hpCap,normalizeDifficulty,learnedSkills,setExtras,offerCount,META,AUGMENT_VALS}=require('./gameRules');
const {getMetaState,addCurrencies,recordBossDefeat}=require('./metaStore');
const {emptyWallet,normalizeCost}=require('./metaTree');
const {currencyGainMultiplier,scaleCurrencyReward}=require('./almighty');
const {bladeShotType}=require('./enemyWeaponGeometry');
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
    lobbyView:player.lobby?player.lobbyView:undefined,
    pos:{x:r2(player.pos.x),y:r2(player.pos.y)},
    speed:{x:r2(player.speed.x),y:r2(player.speed.y)},
    impactIntent:player.impactIntent?{x:r2(player.impactIntent.x),y:r2(player.impactIntent.y)}:undefined,
    sw_angle:r2(player.sw_angle),
    sw_r:r2(player.sw_r),
    sw_w:r2(player.sw_w),
    sw_h:r2(player.sw_h),
    sw_speed:r2(player.sw_speed),
    moveScale:r2(player.moveScale??1),
    combatState:cs,
    augmentMenuOpen:!!(player.augmentMenuOpen||player.manualPaused||player.tutorialConfirm||player.introPaused||player.roulettePause),
    tutorialPhase:player.tutorial&&!player.tutorialFinished?player.tutorialPhase:undefined,
    xp:player.xp,
    physicsAck:player.physicsAck,
  };
}

function compactPlayerJoin(player){
  return {
    id:player.id,
    lobby:player.lobby||undefined,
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
    difficulty:player.difficulty,
    tutorial:!!player.tutorial,
    tutorialPhase:player.tutorial&&!player.tutorialFinished?player.tutorialPhase:undefined,
    tutorialFinished:!!player.tutorialFinished,
    tutorialDeaths:player.tutorialDeaths||0,
    metaState:player.runMetaState,
  };
}

export function isSwordsaintWave(shot){
  return bladeShotType(shot)==='swordsaint';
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
    if(isSwordsaintWave(row)||row.kind==='galeGust')row={...row,firstSeenAt:old?.firstSeenAt??at};
    const spinDownStart=row.spinDownAge!=null?(old?.spinDownStart??(at-row.spinDownAge)):undefined;
    const withSpinDown=target=>spinDownStart!=null?{...target,spinDownAge:row.spinDownAge,spinDownMs:row.spinDownMs,spinDownStart}:target;
    // The server holds shots still while the room is paused (augment choice).
    // Two polls can land in one server tick, so only a position unchanged
    // for 150ms counts as paused.
    // Clock hands and spinning-down wheels spin in place, so their spin state has to stand still too.
    if(old&&row.x===old.sx&&row.y===old.sy&&(row.kind!=='clockhand'||row.spinAngle===old.spinAngle)&&(row.kind!=='wheel'||row.spinDownAge===old.spinDownAge)){
      if(old.frozen||at-old.st<150)return old.endedAt?{...old,endedAt:undefined}:old;
      return withSpinDown({...row,sx:row.x,sy:row.y,st:old.st,t:at,frozen:true});
    }
    if(old&&!old.frozen&&old.owner===row.owner&&old.vx===row.vx&&old.vy===row.vy){
      const t=(at-old.t)/1000,drift=Math.hypot(old.x+old.vx*t-row.x,old.y+old.vy*t-row.y);
      if(drift<40)return withSpinDown({...old,...(row.spinAngle!=null?{spinAngle:row.spinAngle}:{}),...(row.r!=null?{r:row.r}:{}),...(row.kind==='clockhand'?{sizeScale:row.sizeScale}:{}),sx:row.x,sy:row.y,st:at,endedAt:undefined});
    }
    if(old&&!old.frozen&&old.owner===row.owner){
      const cur=shotAt(old,at);
      if(Math.hypot(cur.x-row.x,cur.y-row.y)<90){
        return withSpinDown({...row,sx:row.x,sy:row.y,st:at,t:at,bx:cur.x,by:cur.y,bvx:old.vx,bvy:old.vy,bt:at});
      }
    }
    return withSpinDown({...row,sx:row.x,sy:row.y,st:at,t:at});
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
    this.attackPending=false;this.nextSync=0;this.nextAttack=0;this.lastSyncAt=-Infinity;this.urgentSync=false;
    this.enemyMotion=new MotionBuffer(60);this.playerMotion=new MotionBuffer();
    this.projectiles={list:[],at:0};this.threat={level:1,elapsed:0};this.bossRing=null;this.stageTheme=null;this.fieldEvent=null;this.seenBlasts=new Set();this.hazards={list:[],at:0};this.skillZones={list:[],walls:[],decoys:[],at:0};
    this.socket=null;this.activePlayer=null;this.clockOffset=0;
    this.runCurrencyBonus=emptyWallet();
  }
  serverNow(){
    return Date.now()+(this.clockOffset||0);
  }
  reset(){
    this.nextSync=0;this.nextAttack=0;this.enemyList=[];this.orbs=[];this.orbsAt=0;this.pendingOrbs.clear();this.pendingOrbAwards=[];this.enemyMotion.clear();this.playerMotion.clear();
    this.projectiles={list:[],at:0};this.threat={level:1,elapsed:0};this.bossRing=null;this.stageTheme=null;this.fieldEvent=null;this.seenBlasts.clear();this.hazards={list:[],at:0};this.skillZones={list:[],walls:[],decoys:[],at:0};
    this.attackPending=false;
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
      this.recoverPlayerPosition(player);
    }
    this.projectiles=mergeShots(this.projectiles,payload.projectiles||[],at,this.enemyMotion.delay);
    if(payload.threat)this.threat={...payload.threat,at};
    const stamp=Number.isFinite(payload.t)?payload.t:undefined;
    const sentAt=stamp===undefined?at:Math.min(at,stamp+this.enemyMotion.offset);
    if(stamp===undefined||this.hazards.stamp===undefined||stamp>=this.hazards.stamp){
      // A delayed snapshot carries the countdown from when it was sent.
      this.hazards={list:payload.hazards||[],at:sentAt,stamp};
      this.bossRing=payload.bossRing||null;
      this.stageTheme=payload.stageTheme||null;
      this.fieldEvent=payload.fieldEvent||null;
      this.fieldEventEnd=payload.fieldEventEnd||null;
      this.blitzTimer=payload.blitzTimer||null;
      this.bossEncore=payload.bossEncore||null;
      this.variantCores=Array.isArray(payload.variantCores)?payload.variantCores:[];
    }
    this.skillZones={list:payload.skillZones||[],walls:payload.walls||[],decoys:payload.decoys||[],tamedVariants:payload.tamedVariants||[],at,sentAt};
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
    // 로비 배경 영웅이 얻은 보스 처치·재화는 플레이어 기록에 넣지 않는다.
    socket.on('boss:defeated',bossType=>{
      if(bossType&&!this.activePlayer?.lobby) recordBossDefeat(bossType);
    });
    socket.on('currencies:earn',ev=>{
      if (!ev||this.activePlayer?.lobby) return;
      const base=normalizeCost(ev);
      const reward=scaleCurrencyReward(base,currencyGainMultiplier());
      this.runCurrencyBonus.shards+=reward.shards-base.shards;
      this.runCurrencyBonus.seals+=reward.seals-base.seals;
      this.runCurrencyBonus.essences+=reward.essences-base.essences;
      addCurrencies(reward);
    });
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
    if(this.rejoining||!player||player.dps||player.hp<=0||!this.hasLiveSocket())return;
    this.rejoining=true;
    try{
      const res=await this.emitWithAck('player:join',{
        ...compactPlayerJoin(player),augments:[...(player.augments||[])],bonusAugments:player.bonusAugments||0,
        focusedSkill:player.focusedSkill,originBlessings:player.originBlessings,originSpecialistSkill:player.originSpecialistSkill,
        originReviveUsed:player.originReviveUsed,replacedRunAugments:player.replacedRunAugments,rejoin:true,
      });
      if(res&&res.ok&&this.activePlayer===player){
        this.playerList=res.players||this.playerList;
        if(res.player)this.applyRecord(player,res.player);
      }
    }catch(err){console.warn('Rejoin:',err.message);}
    finally{this.rejoining=false;}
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
    if(row.dps){
      player.dps=row.dps;
      if(row.dps.phase==='draft'||row.dps.phase==='ready'||row.dps.phase==='exhausted'){
        player.xp=row.dps.xp;
        player.lv=row.lv;
      }
    }else{
      if(Number.isFinite(row.xp)&&row.xp>(player.xp||0))player.xp=row.xp;
      if(Number.isFinite(row.lv)&&row.lv>(player.lv||1))player.lv=row.lv;
    }
    if(row.tutorialFinished)player.tutorialFinished=true;
    if(row.tutorialSpread)player.tutorialSpread=row.tutorialSpread;
    if(row.tutorialWindStep)player.tutorialWindStep=Math.max(player.tutorialWindStep||0,row.tutorialWindStep);
    if(row.tutorialDeaths>player.tutorialDeaths)player.tutorialDeaths=row.tutorialDeaths;
    this.applyPhysics(player,{seq:row.physicsSeq,x:row.physicsX,y:row.physicsY,vx:row.physicsVx,vy:row.physicsVy,hits:row.physicsHits});
    if((row.augments||[]).length>=(player.augments||[]).length){
      const previousMax=modifiers(player.augments).thrustCharges;
      player.augments=row.augments||[];
      player.replacedRunAugments=row.replacedRunAugments||[];
      player.loadout=row.loadout??learnedSkills(player.loadout,player.augments);
      if (row.spells) player.spells=row.spells;
      if (row.focusedSkill!==undefined) player.focusedSkill=row.focusedSkill;
      player.augmentOffer=row.augmentOffer||null;
      player.originBlessings=row.originBlessings||[];
      player.originSpecialistSkill=row.originSpecialistSkill||null;
      const max=modifiers(player.augments).thrustCharges;
      if(player.skills&&max!==previousMax)player.skills.charges=Math.min(max,player.skills.charges+Math.max(0,max-previousMax));
    }
    player.skipped=row.skipped||0;
    player.lostAugments=row.lostAugments||[];
    player.devoured=row.devoured||[];player.goldenKills=row.goldenKills||0;
    setExtras(player.augments,{skipped:player.skipped,lost:player.lostAugments,devoured:player.devoured,goldenKills:player.goldenKills,meta:META.compileMeta(player.runMetaState||getMetaState(),!player.tutorial&&!player.dps?.settings?.disableMeta),originBlessings:player.originBlessings||[],originSpecialistSkill:player.originSpecialistSkill||null});
    if(row.difficulty!==undefined||row.hard!==undefined)player.difficulty=normalizeDifficulty(row.difficulty??row.hard);
    // 작은 승리 & 생명의 뿌리 stacks grow max HP on the server; apply them too so HP is not clamped below it.
    player.smallWinStacks=row.smallWinStacks||0;
    player.healVitalGrowthStacks=row.healVitalGrowthStacks||0;
    const nextHpmax=Math.round(stats(player.lv,player.augments,player.difficulty,player.mode==='pvp').hpmax*(1+player.smallWinStacks*AUGMENT_VALS.smallWin.hp)*(1+Math.min(AUGMENT_VALS.healVitalGrowth.maxCap,player.healVitalGrowthStacks*AUGMENT_VALS.healVitalGrowth.maxHpPerCast)));
    // If an in-flight server snapshot predates a local level-up, preserve the
    // level-up HP gain so the UI does not flash a phantom hurt effect.
    const pendingLevelGain=row.hp>0&&row.lv&&row.lv<player.lv?Math.max(0,nextHpmax-(row.hpmax||nextHpmax))+Math.round(nextHpmax*.1)*(player.lv-row.lv):0;
    player.hp=row.hp>0?Math.min(hpCap(nextHpmax,player.augments),row.hp+pendingLevelGain):row.hp;
    player.shield=row.shieldUntil>this.serverNow()?row.shield:0;
    // Keep the expiry on the local clock so the bubble disappears on time even when no new record arrives.
    player.shieldEndsAt=player.shield>0?performance.now()+(row.shieldUntil-this.serverNow()):0;
    player.reviveUsed=row.reviveUsed;player.invulnerableUntil=row.invulnerableUntil;
    player.sleepUntil=row.sleepUntil||0;
    if(player.skills){
      const nowServer=this.serverNow();
      player.skills.sleepUntil=row.sleepUntil>nowServer?performance.now()+(row.sleepUntil-nowServer):0;
    }
    player.originReviveUsed=!!row.originReviveUsed;
    if(row.shieldBreakAt>(player.shieldBreakAt||0))player.shieldBreakAt=row.shieldBreakAt;
    if(row.impactHurtSeq!=null)player.impactHurtSeq=row.impactHurtSeq;
    player.hpmax=nextHpmax;
    const previousBonus=player.bonusAugments||0;
    player.bonusAugments=Math.max(previousBonus,Number(row.bonusAugments)||0);
    if(!player.dps&&player.bonusAugments>previousBonus&&(player.augments||[]).length<offerCount(player.lv,player.bonusAugments))player.augmentMenuAt=performance.now()+800;
    if(row.lastAugmentGrant!==undefined)player.lastAugmentGrant=row.lastAugmentGrant;
    player.poisonUntil=row.poisonUntil||0;
    player.slowUntil=row.slowUntil||0;
    player.slowFactor=row.slowFactor??1;
    if(row.debuffs!==undefined)player.debuffs=row.debuffs;
  }
  async addPlayer(player,dps,dpsDraft,resume){
    player.runMetaState=getMetaState();
    this.runCurrencyBonus=emptyWallet();
    const payload=compactPlayerJoin(player);
    if(resume){
      const {player:fields,currencyBonus,...rest}=resume;
      this.runCurrencyBonus=normalizeCost(currencyBonus);
      Object.assign(payload,fields,{rejoin:true,resume:rest});
    }
    if(dps){
      payload.dps=dps;
      payload.dpsDraft=dpsDraft;
    }
    const res=await this.emitWithAck('player:join',payload);
    if(!res||!res.ok)throw new Error((res&&res.error)||'Local game worker is not ready');
    if(Number.isFinite(res.serverTime))this.clockOffset=res.serverTime-Date.now();
    this.playerList=res.players||[];
    if(Array.isArray(res.items))this.applyItemList(res.items);
    if(res.player)this.applyRecord(player,res.player);
  }
  // 판을 이어 하기 위한 짧은 기록 (runResume.snapshot). 없거나 실패하면 null.
  async runSnapshot(){
    if(!this.hasLiveSocket())return null;
    const bonus=this.runCurrencyBonus;
    const snapshot=await this.emitWithAck('run:snapshot',null,1000).catch(()=>null);
    return snapshot?{...snapshot,currencyBonus:{...bonus}}:null;
  }
  async startDps(player,settings){
    const res=await this.emitWithAck('dps:start',{id:player.id,settings});
    if(!res?.ok)throw new Error(res?.error||'측정을 시작할 수 없습니다.');
    this.applyRecord(player,res.player);
  }
  async chooseAugment(player,augment){
    const res=await this.emitWithAck('augment:choose',{id:player.id,augment,player:compactPlayerSync(player)});
    if(!res||!res.ok)throw new Error((res&&res.error)||'Augment failed');
    if(res.row)this.applyRecord(player,res.row);
    return res.row;
  }
  async finishTutorial(player){
    const res=await this.emitWithAck('tutorial:finish',{id:player.id});
    if(!res?.ok)throw new Error(res?.error||'Tutorial could not be completed');
    this.applyRecord(player,res.row);
  }
  async revive(player){
    const res=await this.emitWithAck('player:revive',{id:player.id});
    if(!res?.ok)throw new Error(res?.error||'Revive failed');
    this.applyRecord(player,res.row);
  }
  async castSpell(player,spell){
    const res=await this.emitWithAck('player:spell',{id:player.id,spell});
    if(!res||!res.ok)throw new Error((res&&res.error)||'Spell failed');
    if(res.row)this.applyRecord(player,res.row);
    return res.row;
  }
  async debugBoss(player,boss){
    const res=await this.emitWithAck('boss:debug',{id:player.id,boss});
    if(!res||!res.ok)throw new Error((res&&res.error)||'Boss jump failed');
    if(res.row)this.applyRecord(player,res.row);
    return res;
  }
  reportClientError(player,info){
    api.post('/client-error',{player:player&&player.id,...info}).catch(()=>{});
  }
  async sendMemo(player,text,ctx,screenshot){
    return (await api.post(`/player/${player.id}/memo`,screenshot?{text,ctx,screenshot}:{text,ctx})).data;
  }
  async chooseSynergyFocus(player,synergyId){
    const res=await this.emitWithAck('augment:synergyFocus',{id:player.id,synergyId});
    if (!res||!res.ok||!res.row) throw new Error((res&&res.error)||'시너지 집중을 선택하지 못했습니다.');
    this.applyRecord(player,res.row);
    return res.row;
  }
  async rerollAugment(player,index){
    const res=await this.emitWithAck('augment:reroll',{id:player.id,index});
    if(!res||!res.ok)throw new Error((res&&res.error)||'Reroll failed');
    if(res.row)this.applyRecord(player,res.row);
    return res.row;
  }
  // Server time of the enemies drawn right now; the server checks enemy
  // blades against this player where they were on screen.
  viewStamp(now){
    const t=this.enemyMotion.stampAt(now);
    return Number.isFinite(t)?Math.round(t):undefined;
  }
  recoverPlayerPosition(player){
    if(Number.isFinite(player.pos.x)&&Number.isFinite(player.pos.y)){
      if(!Number.isFinite(player.speed.x)||!Number.isFinite(player.speed.y)){
        player.speed.x=0;player.speed.y=0;
      }
      return true;
    }
    const row=this.playerList.find(p=>p._id===player.id);
    if(!row||!Number.isFinite(row.x)||!Number.isFinite(row.y))return false;
    player.pos.x=row.x;player.pos.y=row.y;
    player.speed.x=0;player.speed.y=0;
    if(player.swordPoses)player.swordPoses.length=0;
    return true;
  }
  sync(player,now){
    this.activePlayer=player;
    if(!this.hasLiveSocket()||!this.recoverPlayerPosition(player))return;
    // A contact or a sharp turn can affect combat before the next regular sync.
    // After unpausing, the engine needs the new state before it receives a cast.
    if(now>=this.nextSync||(this.urgentSync&&(player.skills?.bursts?.length||now-this.lastSyncAt>=16))){
      const transport=this.urgentSync?this.socket:(this.socket.volatile||this.socket);
      this.nextSync=now+50;this.lastSyncAt=now;this.urgentSync=false;
      transport.emit('player:sync',{...compactPlayerSync(player),vt:this.viewStamp(now)});
    }
  }
  resolveRoulette(id,spinId){
    if(this.socket&&id)this.socket.emit('roulette:resolve',{id,spinId});
  }
  requestSync(){
    this.urgentSync=true;
  }
  attackEnemies(player,onResult,now){
    if(!this.hasLiveSocket()||this.attackPending||now<this.nextAttack||!this.recoverPlayerPosition(player))return;
    const poses=(player.swordPoses||[]).splice(0),bursts=(player.skills?.bursts||[]).splice(0);
    for(const burst of bursts)if(burst.kind==='slam')burst.vt=this.viewStamp(now);
    const payload={id:player.id,pos:{x:player.pos.x,y:player.pos.y},poses,bursts};
    this.attackPending=true;
    this.nextAttack=now+1000/30;
    this.emitWithAck('enemy:attack',payload,2500).then(result=>{
      if(player.hp>0&&Array.isArray(result?.hits)){
        if(result.record)this.applyRecord(player,result.record);
        onResult(result);
      }
    }).catch(err=>console.warn('Attack sync:',err.message)).finally(()=>{this.attackPending=false;});
  }
  kill(player,reason='kill'){
    if(this.activePlayer===player)this.activePlayer=null;
    this.playerList=this.playerList.filter(p=>p._id!==player.id);
    const payload={id:player.id,reason};
    if(player.dps)return this.emitWithAck('player:kill',payload);
    // 일반 판도 응답을 받아 결과 화면에 얻은 재화를 표시한다.
    if(this.hasLiveSocket()){
      const bonus=this.runCurrencyBonus;
      return this.emitWithAck('player:kill',payload).then(result=>{
        if(!result?.runWallet)return result;
        const wallet=normalizeCost(result.runWallet);
        return {...result,runWallet:{
          shards:wallet.shards+bonus.shards,
          seals:wallet.seals+bonus.seals,
          essences:wallet.essences+bonus.essences,
        }};
      }).catch(()=>null);
    }
    if(this.socket)this.socket.emit('player:kill',payload);
    return Promise.resolve();
  }
  collectOrb(id){
    if(!id)return;
    this.pendingOrbs.add(id);
    if(this.socket)this.socket.emit('orb:collect',{id});
  }
  ate(item,player){
    this.pendingItems.add(item.id);
    const row=this.itemById.get(item.id);
    if(row)Object.assign(row,{x:item.pos.x,y:item.pos.y,color:item.color,xp:item.xp,r:item.r});
    const payload={id:item.id,pos:item.pos,color:item.color,xp:item.xp,r:item.r,playerId:player.id};
    this.socket?.emit('item:ate',payload);
    this.pendingItems.delete(item.id);
  }
}
export const map=new MapState();
export {MapState};
