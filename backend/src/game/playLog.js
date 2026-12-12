// Per-run play logs for balance tuning. The server already sees every tick,
// attack result and damage event, so it records one timeline per player and
// writes it to disk when the run ends (death, kill request or disconnect).
//
// File: <dir>/<startISO>_<name>_<id8>.json  (full timeline)
//       <dir>/index.jsonl                    (one summary line per run)
const fs=require('fs');
const path=require('path');
const {stats}=require('../../../frontend/src/gameRules');

const SAMPLE_MS=1000;
const ACHIEVEMENT_PROGRESS_MS=200;
const NEARBY_RADIUS=500;
const LOW_HP=.3, RECOVERED_HP=.5;
const BURST_WINDOW_MS=3000, BURST_SHARE=.35;
const MAX_SAMPLES=3600*3;      // ~3 hours; older rows are dropped
const MAX_EVENTS=5000;

const round=(v,d=1)=>{const f=10**d;return Math.round((Number(v)||0)*f)/f;};
const emptyWindow=()=>({dealt:0,hits:0,kills:0,xp:0,taken:0,rawTaken:0,absorbed:0,hitsTaken:0,minHp:Infinity,moveSum:0,moveTicks:0,moved:0});
const activeMs=(s,now)=>Math.max(0,Math.min(now,s.pausedAt??now)-s.startedAt-s.pausedMs);

// 맞힌 기록의 표시로 피해 출처를 정한다: 증강 > 스킬 > 원소 > 검기 > 검 베기.
const HIT_ELEMENTS=['smite','lightning','shock','burn','bleed','thorns'];
function hitSource(h) {
  if (h.logSource) return h.logSource;
  if (h.aug) return `aug:${h.aug}`;
  if (h.skill) return `skill:${h.skill}`;
  for (const k of HIT_ELEMENTS) if (h[k]) return `el:${k}`;
  return h.blade?'blade':'sword';
}

class PlayLogger {
  constructor({dir=process.env.PLAY_LOG_DIR||path.join(__dirname,'../../logs/play'),enabled=process.env.PLAY_LOG!=='0',write}={}) {
    this.dir=dir;this.enabled=enabled;this.sessions=new Map();this.endListeners=[];this.progressListeners=[];
    this.write=write||((file,text,append)=>{
      fs.mkdirSync(path.dirname(file),{recursive:true});
      (append?fs.appendFileSync:fs.writeFileSync)(file,text);
    });
  }
  onProgress(fn) {this.progressListeners.push(fn);}
  publishProgress(s,now) {
    if (!this.progressListeners.length || s.mode!=='pve' || s.visitedPvp || now<s.nextProgressAt) return;
    s.nextProgressAt=now+ACHIEVEMENT_PROGRESS_MS;
    const summary=this.summary(s,s.diedAt??now,'playing');
    for (const fn of this.progressListeners) {
      try {fn(summary);} catch (err) {console.error('Run progress listener failed:',err.message);}
    }
  }
  start(player,now=Date.now()) {
    if (!this.enabled || !player || player.tutorial || player.lobby) return null;
    const id=String(player._id??player.id);
    if (this.sessions.has(id)) return this.sessions.get(id);
    const s={id,name:player.name||'',mode:player.mode==='pvp'?'pvp':'pve',difficulty:player.difficulty,visitedPvp:player.mode==='pvp',bosses:0,startedAt:now,lastSample:now,loadout:player.loadout||[],spells:player.spells||[],
      pausedAt:player.choosingAugment?now:null,pausedMs:0,lastSampleActiveMs:0,
      samples:[],events:[],window:emptyWindow(),recent:[],lastBurstAt:-Infinity,
      low:null,last:{hp:player.hp,hpmax:player.hpmax,lv:player.lv||1,xp:player.xp||0,augments:[...(player.augments||[])],reviveUsed:!!player.reviveUsed},
      totals:{dealt:0,hits:0,kills:0,xp:0,taken:0,rawTaken:0,absorbed:0,hitsTaken:0,heal:0,shieldGained:0,spells:{},takenBySource:{},killsByThreat:{},dealtBySource:{},killsByType:{}},
      ach:{bossEncounters:[],activeBoss:null,projectilesDeflected:0,bossGimmickBreaks:0,variantsKilled:{},fieldEventsCleared:0,lastStandTriggers:0,activeContracts:(player.meta&&Array.isArray(player.meta.activeContracts))?player.meta.activeContracts.slice():[],revivesUsed:0,deathSource:null},
      nextProgressAt:now,
      peak:{lv:player.lv||1,threat:1,nearby:0,dps:0},minHpRatio:1,lowHpCount:0,lowHpMs:0,bursts:0,diedAt:null};
    this.sessions.set(id,s);
    this.event(s,now,'start',{loadout:s.loadout,spells:s.spells,hp:player.hp,hpmax:player.hpmax});
    return s;
  }
  get(id) {return this.sessions.get(String(id));}
  setPaused(id,paused,now=Date.now()) {
    const s=this.get(id);
    if (!s || s.diedAt!==null || paused===(s.pausedAt!==null)) return;
    if (paused) s.pausedAt=now;
    else {
      s.pausedMs+=Math.max(0,now-s.pausedAt);
      s.pausedAt=null;
    }
  }
  event(s,now,type,data={}) {
    if (!s) return;
    s.events.push({t:round(activeMs(s,now)/1000),at:new Date(now).toISOString(),type,...data});
    if (s.events.length>MAX_EVENTS) s.events.splice(0,s.events.length-MAX_EVENTS);
  }
  note(id,type,data,now=Date.now()) {this.event(this.get(id),now,type,data);}

  // Called every AI tick with the living players and the arena.
  tick(players,arena,now=Date.now()) {
    if (!this.enabled) return;
    const threat=arena.threat(now);
    for (const p of players) {
      if (p.tutorial || p.lobby) continue;
      const s=this.get(p._id)||this.start(p,now);
      if (!s) continue;
      s.window.minHp=Math.min(s.window.minHp,p.hp);
      if (s.pausedAt===null) {
        s.window.moveSum+=Number.isFinite(p.moveScale)?p.moveScale:1;s.window.moveTicks++;
        // Teleports (boss arena entry, respawn) are not movement.
        const step=s.lastPos?Math.hypot(p.x-s.lastPos.x,p.y-s.lastPos.y):0;
        if (step<200) s.window.moved+=step;
      }
      s.lastPos={x:p.x,y:p.y};
      if (p.mode==='pvp') s.visitedPvp=true;
      s.loadout=p.loadout||s.loadout;
      s.spells=p.spells||s.spells;
      this.watchHealth(s,p,now);
      if (p.lv>s.last.lv) this.event(s,now,'levelUp',{lv:p.lv,threat:threat.level});
      if ((p.augments||[]).length>s.last.augments.length) {
        for (const a of (p.augments||[]).slice(s.last.augments.length)) this.event(s,now,'augment',{augment:a,lv:p.lv});
      }
      s.last={hp:p.hp,hpmax:p.hpmax,lv:p.lv||1,xp:p.xp||0,augments:[...(p.augments||[])],reviveUsed:!!p.reviveUsed,shield:p.shieldUntil>now?p.shield||0:0};
      s.peak.lv=Math.max(s.peak.lv,p.lv||1);s.peak.threat=Math.max(s.peak.threat,threat.level);
      if (now-s.lastSample>=SAMPLE_MS) this.sample(s,p,arena,threat,now);
      if (!p.dps && p.hp>0) this.publishProgress(s,now);
    }
  }
  watchHealth(s,p,now) {
    const ratio=p.hpmax>0?p.hp/p.hpmax:1;
    s.minHpRatio=Math.min(s.minHpRatio,ratio);
    if (!s.low && ratio>0 && ratio<LOW_HP) {
      s.low={since:activeMs(s,now),minHp:p.hp,minRatio:ratio};s.lowHpCount++;
      this.event(s,now,'danger',{kind:'lowHp',hp:p.hp,hpmax:p.hpmax,ratio:round(ratio,2)});
    } else if (s.low) {
      if (p.hp<s.low.minHp) {s.low.minHp=p.hp;s.low.minRatio=ratio;}
      if (ratio>=RECOVERED_HP) this.closeLow(s,now,'recovered',p);
    }
  }
  closeLow(s,now,how,p) {
    const ms=activeMs(s,now)-s.low.since;s.lowHpMs+=ms;
    this.event(s,now,how==='recovered'?'recovered':'dangerEnd',{kind:'lowHp',durationSec:round(ms/1000),minHp:s.low.minHp,minRatio:round(s.low.minRatio,2),hp:p?.hp});
    s.low=null;
  }
  sample(s,p,arena,threat,now) {
    const w=s.window,elapsed=activeMs(s,now),sec=(elapsed-s.lastSampleActiveMs)/1000;
    const near={};let nearby=0,shotsNear=0;
    for (const e of arena.enemies) if (e.hp>0 && Math.hypot(e.x-p.x,e.y-p.y)<NEARBY_RADIUS) {nearby++;near[e.type]=(near[e.type]||0)+1;}
    for (const sh of arena.projectiles) if (sh.owner==='enemy' && Math.hypot(sh.x-p.x,sh.y-p.y)<NEARBY_RADIUS) shotsNear++;
    const dps=sec>0?w.dealt/sec:0;
    s.peak.nearby=Math.max(s.peak.nearby,nearby);s.peak.dps=Math.max(s.peak.dps,dps);
    s.samples.push({
      t:round(elapsed/1000),at:new Date(now).toISOString(),
      lv:p.lv||1,xp:p.xp||0,hp:p.hp,hpmax:p.hpmax,minHp:Number.isFinite(w.minHp)?Math.min(w.minHp,p.hp):p.hp,
      shield:p.shieldUntil>now?p.shield||0:0,attack:stats(p.lv||1,p.augments,p.difficulty,p.mode==='pvp').damage,augments:(p.augments||[]).length,
      threat:threat.level,enemies:arena.enemies.length,nearby,nearbyTypes:near,shotsNear,
      dealt:w.dealt,dps:round(dps),hits:w.hits,kills:w.kills,xpGain:w.xp,
      taken:w.taken,rawTaken:w.rawTaken,absorbed:w.absorbed,hitsTaken:w.hitsTaken,
      moveScale:w.moveTicks?round(w.moveSum/w.moveTicks,3):null,moveSpeed:sec>0?round(w.moved/sec):0,
      paused:s.pausedAt!==null,danger:!!s.low,
    });
    if (s.samples.length>MAX_SAMPLES) s.samples.splice(0,s.samples.length-MAX_SAMPLES);
    s.window=emptyWindow();s.lastSample=now;s.lastSampleActiveMs=elapsed;
  }

  // Result of arena.attack() for one player.
  attack(id,result,now=Date.now(),threatLevel) {
    const s=this.get(id);if (!s || !result) return;
    const hits=(result.hits||[]).filter(h=>h.damage>0);
    const deflects=(result.hits||[]).filter(h=>h.deflect).length;
    if (deflects>0 && s.ach) {
      s.ach.projectilesDeflected+=deflects;
    }
    const dealt=hits.reduce((a,h)=>a+h.damage,0),kills=hits.filter(h=>h.killed).length;
    s.window.dealt+=dealt;s.window.hits+=hits.length;s.window.kills+=kills;s.window.xp+=result.xp||0;
    const t=s.totals;t.dealt+=dealt;t.hits+=hits.length;t.kills+=kills;t.xp+=result.xp||0;
    t.heal+=result.heal||0;t.shieldGained+=result.shieldGained||0;
    if (kills && threatLevel) t.killsByThreat[threatLevel]=(t.killsByThreat[threatLevel]||0)+kills;
    // 결과 화면용: 준 피해를 출처별로, 처치를 적 종류별로 센다.
    const bySource=t.dealtBySource||(t.dealtBySource={}),byType=t.killsByType||(t.killsByType={});
    for (const h of hits) {
      if (h.logSplit && h.logSplit.length) {
        let left=h.damage;
        for (let i=0;i<h.logSplit.length;i++) {
          const [key,share]=h.logSplit[i];
          const part=i===h.logSplit.length-1?left:Math.min(left,Math.round(h.damage*share));
          if (part>0) bySource[key]=(bySource[key]||0)+part;
          left-=part;
        }
      } else {
        const key=hitSource(h);bySource[key]=(bySource[key]||0)+h.damage;
      }
      const type=h.killed&&h.enemyBody&&h.enemyBody.type;
      if (type) byType[type]=(byType[type]||0)+1;
    }
  }
  orbXp(id,xp) {
    const s=this.get(id);if (!s || !(xp>0)) return;
    s.window.xp+=xp;s.totals.xp+=xp;
  }
  // One resolved damage event: before/after come from progression.damage().
  damage(id,{source='unknown',raw=0,before,after}={},now=Date.now()) {
    const s=this.get(id);if (!s || !before || !after) return;
    const lost=Math.max(0,before.hp-after.hp),absorbed=Math.max(0,(before.shield||0)-(after.shield||0));
    if (!lost && !absorbed) return;
    const w=s.window,t=s.totals;
    w.taken+=lost;w.rawTaken+=raw;w.absorbed+=absorbed;w.hitsTaken++;w.minHp=Math.min(w.minHp,after.hp);
    t.taken+=lost;t.rawTaken+=raw;t.absorbed+=absorbed;t.hitsTaken++;
    t.takenBySource[source]=(t.takenBySource[source]||0)+lost;
    const hpmax=before.hpmax||s.last.hpmax||100;
    // Burst: a big share of max HP lost within a few seconds.
    const elapsed=activeMs(s,now);
    s.recent.push({at:elapsed,lost});s.recent=s.recent.filter(r=>elapsed-r.at<=BURST_WINDOW_MS);
    const burst=s.recent.reduce((a,r)=>a+r.lost,0);
    if (burst>=hpmax*BURST_SHARE && elapsed-s.lastBurstAt>BURST_WINDOW_MS) {
      s.lastBurstAt=elapsed;s.bursts++;
      this.event(s,now,'danger',{kind:'burst',lost:burst,windowSec:BURST_WINDOW_MS/1000,hp:after.hp,hpmax,lastSource:source});
    }
    if (after.reviveUsed && !before.reviveUsed) this.event(s,now,'danger',{kind:'revive',source,hp:after.hp,hpmax});
    const ratio=hpmax>0?after.hp/hpmax:1;
    s.minHpRatio=Math.min(s.minHpRatio,ratio);
    if (!s.low && after.hp>0 && ratio<LOW_HP) {
      s.low={since:elapsed,minHp:after.hp,minRatio:ratio};s.lowHpCount++;
      this.event(s,now,'danger',{kind:'lowHp',hp:after.hp,hpmax,ratio:round(ratio,2),source});
    } else if (s.low && after.hp<s.low.minHp) {s.low.minHp=after.hp;s.low.minRatio=ratio;}
    s.last.hp=after.hp;
    if (s.ach && s.ach.activeBoss && lost>0) s.ach.activeBoss.hitsTaken++;
    if (after.hp<=0 && s.diedAt===null) {
      s.diedAt=now;
      if (s.ach && !s.ach.deathSource) s.ach.deathSource=source;
      this.event(s,now,'death',{source,raw,lv:s.last.lv,hpmax});
    }
  }
  bossStart(id,bossType,now=Date.now()) {
    const s=this.get(id);if (!s || !s.ach) return;
    s.ach.activeBoss={type:bossType||'unknown',startedAt:activeMs(s,now),hitsTaken:0};
  }
  boss(id,now=Date.now(),bossType) {
    const s=this.get(id);if (!s) return;
    s.bosses++;
    if (s.ach) {
      const ab=s.ach.activeBoss;
      const dur=ab?Math.max(0,round((activeMs(s,now)-ab.startedAt)/1000,1)):999;
      const hits=ab?ab.hitsTaken:1;
      const bType=(ab&&ab.type)||bossType||'unknown';
      s.ach.bossEncounters.push({type:bType,durationSec:dur,hitsTaken:hits});
      s.ach.activeBoss=null;
    }
    this.event(s,now,'bossKill',{lv:s.last.lv,bossType});
  }
  noteGimmickBreak(id) {
    const s=this.get(id);if (!s || !s.ach) return;
    s.ach.bossGimmickBreaks++;
  }
  noteVariantKill(id,variantId) {
    const s=this.get(id);if (!s || !s.ach || !variantId) return;
    s.ach.variantsKilled[variantId]=(s.ach.variantsKilled[variantId]||0)+1;
  }
  noteFieldEvent(id) {
    const s=this.get(id);if (!s || !s.ach) return;
    s.ach.fieldEventsCleared++;
  }
  noteLastStand(id) {
    const s=this.get(id);if (!s || !s.ach) return;
    s.ach.lastStandTriggers++;
  }
  noteCoinRevive(id) {
    const s=this.get(id);if (!s || !s.ach) return;
    s.ach.revivesUsed++;
  }
  // Listener gets the summary of every finished run that was long enough to log.
  onEnd(fn) {if (typeof fn==='function') this.endListeners.push(fn);}
  spell(id,spellId,now=Date.now()) {
    const s=this.get(id);if (!s) return;
    s.totals.spells[spellId]=(s.totals.spells[spellId]||0)+1;
    this.event(s,now,'spell',{spell:spellId,hp:s.last.hp,hpmax:s.last.hpmax});
  }

  // Playtest memo written from the pause screen. It goes into the run's
  // timeline and is appended to memos.jsonl at once, so it survives even if
  // the run log is never written.
  // An optional screenshot ({ext, data: Buffer}) is written to shots/ and the
  // memo keeps its path relative to the log dir.
  memo(id,text,ctx={},now=Date.now(),shot=null) {
    const body=String(text||'').trim().slice(0,4000);
    if (!body) return null;
    const s=this.get(id);
    const t=s?round(activeMs(s,now)/1000):null;
    const context={lv:s?s.last.lv:undefined,hp:s?s.last.hp:undefined,hpmax:s?s.last.hpmax:undefined,augments:s?s.last.augments:undefined,...ctx};
    if (shot && shot.data && shot.data.length && this.enabled) {
      const stamp=new Date(now).toISOString().replace(/[:.]/g,'-');
      const rel=`shots/${stamp}_${String(id).replace(/[^\w-]+/g,'_').slice(0,8)}.${shot.ext==='png'?'png':'jpg'}`;
      try {this.write(path.join(this.dir,rel),shot.data);context.screenshot=rel;}
      catch (err) {console.error('Play memo screenshot write failed:',err.message);}
    }
    if (s) {s.memos=(s.memos||0)+1;this.event(s,now,'memo',{text:body,...context});}
    const row={at:new Date(now).toISOString(),player:String(id),name:s?s.name:'',runStartedAt:s?new Date(s.startedAt).toISOString():null,t,text:body,...context};
    if (this.enabled) {
      try {this.write(path.join(this.dir,'memos.jsonl'),JSON.stringify(row)+'\n',true);}
      catch (err) {console.error('Play memo write failed:',err.message);}
    }
    return row;
  }

  summary(s,endedAt,reason) {
    const sec=activeMs(s,endedAt)/1000,perSec=sec>0?1/sec:0,t=s.totals;
    const achRaw=s.ach||{};
    const encs=Array.isArray(achRaw.bossEncounters)?achRaw.bossEncounters:[];
    const encTypes=[];let minDur=Infinity,noHitCount=0;
    for (let i=0;i<encs.length;i++) {
      const e=encs[i];
      if (e.type && encTypes.indexOf(e.type)<0) encTypes.push(e.type);
      if (e.durationSec<minDur) minDur=e.durationSec;
      if (e.hitsTaken===0) noHitCount++;
    }
    const sc=t.spells||{};
    let spellsCastTotal=0;
    for (const k of Object.keys(sc)) spellsCastTotal+=Number(sc[k])||0;
    return {id:s.id,runId:`${s.startedAt}_${String(s.id).slice(0,8)}`,name:s.name,mode:s.mode,difficulty:s.difficulty,visitedPvp:s.visitedPvp,bosses:s.bosses,reason,startedAt:new Date(s.startedAt).toISOString(),endedAt:new Date(endedAt).toISOString(),
      durationSec:round(sec),died:s.diedAt!==null,memos:s.memos||0,finalLv:s.last.lv,finalXp:s.last.xp,peakLv:s.peak.lv,peakThreat:s.peak.threat,
      loadout:s.loadout,spells:s.spells,augments:s.last.augments,
      kills:t.kills,killsPerMin:round(t.kills*60*perSec,2),damageDealt:t.dealt,avgDps:round(t.dealt*perSec),peakDps:round(s.peak.dps),
      damageTaken:t.taken,rawDamageTaken:t.rawTaken,shieldAbsorbed:t.absorbed,hitsTaken:t.hitsTaken,takenPerMin:round(t.taken*60*perSec),
      takenBySource:t.takenBySource,killsByThreat:t.killsByThreat,dealtBySource:t.dealtBySource||{},killsByType:t.killsByType||{},healFromAttacks:t.heal,shieldGained:t.shieldGained,spellsCast:t.spells,spellsCastTotal,
      ach:{
        bossEncounters:{types:encTypes,minDurationSec:Number.isFinite(minDur)?minDur:999999,noHitCount,list:encs.map(e=>({type:e.type,durationSec:e.durationSec,hitsTaken:e.hitsTaken}))},
        projectilesDeflected:achRaw.projectilesDeflected||0,
        bossGimmickBreaks:achRaw.bossGimmickBreaks||0,
        variantsKilled:achRaw.variantsKilled||{},
        fieldEventsCleared:achRaw.fieldEventsCleared||0,
        lastStandTriggers:achRaw.lastStandTriggers||0,
        runFlags:{activeContracts:achRaw.activeContracts||[],revivesUsed:achRaw.revivesUsed||0,deathSource:achRaw.deathSource||null},
      },
      danger:{lowHpCount:s.lowHpCount,lowHpSec:round(s.lowHpMs/1000),bursts:s.bursts,minHpRatio:round(s.minHpRatio,2),peakNearby:s.peak.nearby}};
  }
  // Ends a run and writes its log. Safe to call more than once.
  end(id,reason='end',now=Date.now()) {
    const s=this.get(id);if (!s) return null;
    this.sessions.delete(String(id));
    const endedAt=s.diedAt??now;
    if (s.low) this.closeLow(s,endedAt,'dangerEnd');
    const summary=this.summary(s,endedAt,s.diedAt!==null?'death':reason);
    this.event(s,endedAt,'end',{reason:summary.reason});
    // Drop accidental runs (joined and left immediately).
    if (round((endedAt-s.startedAt)/1000)<3 && !s.samples.length) return summary;
    const stamp=new Date(s.startedAt).toISOString().replace(/[:.]/g,'-');
    const safe=String(s.name||'player').replace(/[^\w가-힣-]+/g,'_').slice(0,24)||'player';
    const file=path.join(this.dir,`${stamp}_${safe}_${s.id.slice(0,8)}.json`);
    try {
      this.write(file,JSON.stringify({version:1,sampleMs:SAMPLE_MS,summary,events:s.events,samples:s.samples},null,1));
      this.write(path.join(this.dir,'index.jsonl'),JSON.stringify({...summary,file:path.basename(file)})+'\n',true);
    } catch (err) {console.error('Play log write failed:',err.message);}
    for (const fn of this.endListeners) {
      try {fn(summary);} catch (err) {console.error('Run end listener failed:',err.message);}
    }
    return summary;
  }
  endAll(reason='shutdown',now=Date.now()) {for (const id of [...this.sessions.keys()]) this.end(id,reason,now);}
}

const playLog=new PlayLogger();
module.exports={PlayLogger,playLog,SAMPLE_MS,LOW_HP,RECOVERED_HP};
