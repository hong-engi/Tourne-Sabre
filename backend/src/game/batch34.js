// Toy augments that turn a caught enemy into a weapon: 해머 던지기 and 요요.
const rules=require('../../../frontend/src/gameRules');
const {firstCircleHit}=require('../../../frontend/src/arenaGeometry');
const V=rules.AUGMENT_VALS;
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const foe=e=>e.hp>0&&!e.part;
const TAU=Math.PI*2;
const SLOTS={hammerThrow:'hammer34',yoyoEnemy:'yoyo34'};

const methods={
  toyCatch(e,p,id,sk,mod,now){
    if (!foe(e)||e.tier||e.fixed||e.tether||e.toyFly) return;
    sk.icd=sk.icd||{};
    for (const kind of ['hammerThrow','yoyoEnemy']) {
      const slot=SLOTS[kind];
      if (!mod.own[kind]||sk[slot]||now<(sk.icd[kind]||0)) continue;
      const v=V[kind],a=Math.atan2(e.y-p.y,e.x-p.x);
      sk.icd[kind]=now+v.intervalMs;
      sk[slot]={eid:e.id,start:now,until:now+(kind==='hammerThrow'?v.spinMs:v.durationMs),a,dirX:Math.cos(a),dirY:Math.sin(a)};
      e.tether=kind==='hammerThrow'?'hammer':'yoyo';e.tetherBy=id;
      return;
    }
  },
  // 표적 돌파: a dash hit marks the enemy; the next non-dash sword hit pops it.
  dashMarkHit(e,id,ctx,now){
    const v=V.dashMark;
    if (ctx.skill&&ctx.skill.dash) {e.dashMarkBy=id;e.dashMarkUntil=now+v.durationMs;return;}
    if (e.dashMarkBy!==id||!(e.dashMarkUntil>now)) return;
    e.dashMarkUntil=0;
    ctx.after.push(()=>{if (e.hp>0) this.damageEnemy(e,Math.max(1,Math.round(ctx.base*v.power)),id,{sword:true,skillSword:true,swordZone:{base:ctx.base,forceCrit:true},flags:{aug:'dashMark',crit:true}},now);});
  },
  // Dash trail augments are laid once the dash lands, from the start to where the knight
  // really stopped, so steered and highway dashes leave the trail on the road they took.
  dashPathAt(ctx,run){
    const own=ctx.mod.own,dash=rules.SPELLS.find(s=>s.id==='blink'),from={x:ctx.origin.x,y:ctx.origin.y},sk=ctx.sk;
    let ms=dash.duration;
    if (own.highwayDash) {
      const v=V.highwayDash;
      ms=Math.max(ms,Math.round(rules.dashReach(from.x,from.y,ctx.dx,ctx.dy,this.mode,v.maxDistance)/v.speed*1000));
    }
    (sk.later||(sk.later=[])).push({at:ctx.now+ms+60,run:t=>{
      const p=this.playerInfo.get(ctx.id)||ctx.player,ex=p.x-from.x,ey=p.y-from.y,len=Math.hypot(ex,ey);
      const dx=len>1?ex/len:ctx.dx,dy=len>1?ey/len:ctx.dy;
      run(Object.assign({},ctx,{now:t,origin:from,pos:{x:p.x,y:p.y},dx,dy}),Math.max(40,Math.round(len)));
    }});
  },
  // 분신 돌격대: 5 clones dash in a forward fan while the player stands still.
  dashSquadCast(ctx){
    const v=V.dashSquad,dash=rules.SPELLS.find(s=>s.id==='blink'),len=Math.round(dash.distance*ctx.mod.momentum+dash.lungeReach);
    const step=(v.spreadDeg||100)*Math.PI/180/Math.max(1,v.clones-1),mid=(v.clones-1)/2;
    for (let i=0;i<v.clones;i++) this.addZone(ctx,'dashSquad',{look:'dashSquad',shape:'line',at:'origin',angle:(i-mid)*step,len,w:v.width,delay:60,power:v.power,last:550,tag:'squad'},{aug:true});
  },
  toyRelease(e){
    if (e) {e.tether=null;e.tetherBy=null;}
  },
  // A held enemy is pinned in place each tick, so it neither walks nor attacks while swung.
  toyHold(e,x,y,now,id){
    const lim=rules.worldLimit(this.mode);
    e.x=Math.max(-lim+e.r,Math.min(lim-e.r,x));e.y=Math.max(-lim+e.r,Math.min(lim-e.r,y));
    e.vx=0;e.vy=0;e.pushVx=0;e.pushVy=0;
    e.stunUntil=Math.max(e.stunUntil||0,now+200);
    this.markDom(e,id,now+200);
  },
  toyBump(src,id,kind,power,base,now,from){
    for (const o of this.enemies) {
      if (o===src||!foe(o)||now<(o.toyHitAt||0)) continue;
      const at=firstCircleHit(from.x,from.y,src.x,src.y,o.x,o.y,o.r+src.r);
      if (at===null) continue;
      const x=from.x+(src.x-from.x)*at,y=from.y+(src.y-from.y)*at;
      o.toyHitAt=now+V[kind].rehitMs;
      this.damageEnemy(o,Math.max(1,Math.round(base*power)),id,{flags:{aug:kind,fromX:x,fromY:y}},now);
      if (o.hp>0&&!o.fixed&&o.tier!=='boss') {
        const bp=this.players.get(id),bmod=bp&&rules.modifiers(bp.augments);
        const d=Math.hypot(o.x-x,o.y-y)||1,inv=this.domScale(id)*(1+(bmod?.cartoonKnockback||0))/Math.max(.5,o.mass||1);
        o.pushVx=(o.pushVx||0)+(o.x-x)/d*V[kind].push*inv;o.pushVy=(o.pushVy||0)+(o.y-y)/d*V[kind].push*inv;
        o.staggerUntil=Math.max(o.staggerUntil||0,now+250);this.markDom(o,id,o.staggerUntil);
        if ((bmod?.synergy?.cartoon||0)>=6) o.cartoonKnock={by:id,until:now+1500,base};
      }
    }
  },
  toyPeriodic(p,id,sk,mod,now){
    const dt=Math.min(.1,Math.max(0,(now-(sk.toyAt||now))/1000));
    sk.toyAt=now;
    const own=mod.own;
    let base=null;
    const atk=()=>base??(base=this.skillBase(p,mod,sk,now));
    const H=sk.hammer34;
    if (H) {
      const e=this.byId(H.eid),v=V.hammerThrow;
      if (!e||!foe(e)||!own.hammerThrow) {this.toyRelease(e);sk.hammer34=null;}
      else if (now<H.until) {
        const from=H.placed?{x:e.x,y:e.y}:e;
        H.placed=true;
        H.a+=v.turnsPerSec*TAU*dt;
        this.toyHold(e,p.x+Math.cos(H.a)*v.radius,p.y+Math.sin(H.a)*v.radius,now,id);
        this.toyBump(e,id,'hammerThrow',v.power,atk(),now,from);
      } else {
        this.toyRelease(e);sk.hammer34=null;
        e.toyFly={by:id,vx:-Math.sin(H.a)*v.throwSpeed,vy:Math.cos(H.a)*v.throwSpeed,until:now+v.flyMs};
        (sk.flying34||(sk.flying34=[])).push(e.id);
      }
    }
    if (sk.flying34&&sk.flying34.length) {
      const v=V.hammerThrow,lim=rules.worldLimit(this.mode);
      sk.flying34=sk.flying34.filter(eid=>{
        const e=this.byId(eid),f=e&&e.toyFly;
        if (!f||!foe(e)||now>=f.until) {if (e) e.toyFly=null;return false;}
        const x=e.x,y=e.y,dx=f.vx*dt,dy=f.vy*dt,edge=lim-e.r;
        const fraction=(a,d)=>d>0?(edge-a)/d:d<0?(-edge-a)/d:Infinity;
        const travel=Math.max(0,Math.min(1,fraction(x,dx),fraction(y,dy)));
        const tx=x+dx*travel,ty=y+dy*travel;
        let o=null,first=Infinity;
        for (const q of this.enemies) {
          if (q===e||!foe(q)) continue;
          const at=firstCircleHit(x,y,tx,ty,q.x,q.y,q.r+e.r);
          if (at!==null&&at<first) {o=q;first=at;}
        }
        if (!o) {
          this.toyHold(e,tx,ty,now,id);
          if (travel<1) e.toyFly=null;
          return travel===1;
        }
        this.toyHold(e,x+(tx-x)*first,y+(ty-y)*first,now,id);
        const dmg=Math.max(1,Math.round(atk()*v.throwPower));
        for (const t of [o,e]) {
          this.damageEnemy(t,dmg,id,{flags:{aug:'hammerThrow',fromX:e.x,fromY:e.y}},now);
          if (t.hp>0) this.applyStatus(t,{stun:v.stunMs},now,id,0);
        }
        if (o.hp>0&&!o.fixed&&o.tier!=='boss') {
          const bp=this.players.get(id),bmod=bp&&rules.modifiers(bp.augments);
          const s=Math.hypot(f.vx,f.vy)||1,inv=this.domScale(id)*(1+(bmod?.cartoonKnockback||0))/Math.max(.5,o.mass||1);
          o.pushVx=(o.pushVx||0)+f.vx/s*v.push*inv;o.pushVy=(o.pushVy||0)+f.vy/s*v.push*inv;this.markDom(o,id,now+300);
          if ((bmod?.synergy?.cartoon||0)>=6) o.cartoonKnock={by:id,until:now+1500,base:atk()};
        }
        e.toyFly=null;
        return false;
      });
    }
    const Y=sk.yoyo34;
    if (Y) {
      const e=this.byId(Y.eid),v=V.yoyoEnemy;
      if (!e||!foe(e)||!own.yoyoEnemy||now>=Y.until) {this.toyRelease(e);sk.yoyo34=null;}
      else {
        const from=Y.placed?{x:e.x,y:e.y}:e;
        Y.placed=true;
        const sp=Math.hypot(p.vx||0,p.vy||0);
        if (sp>.5) {Y.dirX=p.vx/sp;Y.dirY=p.vy/sp;}
        const keep=(p.r||25)+e.r+10,phase=((now-Y.start)%v.periodMs)/v.periodMs;
        const d=keep+(v.reach-keep)*(.5-.5*Math.cos(phase*TAU));
        this.toyHold(e,p.x+Y.dirX*d,p.y+Y.dirY*d,now,id);
        this.toyBump(e,id,'yoyoEnemy',v.power,atk(),now,from);
      }
    }
  },
};
const SERVER_KEYS=['toyHitAt','toyFly','dashMarkBy'];
function install(Arena,serverOnly){
  Object.assign(Arena.prototype,methods);
  for (const k of SERVER_KEYS) serverOnly.add(k);
}
module.exports={install};
