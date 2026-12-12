// Snapshot interpolation buffer; extrapolation is bounded during jitter.
//
// Snapshots that carry the server's send time (`stamp`) are placed on a
// timeline from that time, not from when the message happened to be handled.
// Mobile networks and busy phone main threads deliver 20Hz snapshots late and
// in bursts; timing them by arrival made enemies run out of buffered frames,
// extrapolate, then snap back once the burst landed. The view delay also
// grows with the delivery jitter measured over the last few seconds, so a
// connection that stalls for ~150ms every second still plays smoothly.
const JITTER_WINDOW=4000; // ms of arrivals that set the clock offset and delay
const MAX_DELAY=200;
const ADAPT_RATE=.06;     // delay/offset may drift 6% of real time (barely visible)
export class MotionBuffer {
  constructor(delay=120){this.minDelay=delay;this.delay=delay;this.frames=[];this.arrivals=[];this.offset=undefined;this.lastNow=undefined;}
  clear(){this.frames=[];this.arrivals=[];this.offset=undefined;this.delay=this.minDelay;this.lastNow=undefined;}
  // time: local performance.now() on arrival; stamp: server time it describes.
  push(rows,time,stamp){
    const stamped=Number.isFinite(stamp),last=this.frames[this.frames.length-1];
    if(stamped&&Number.isFinite(last?.stamp)&&stamp<=last.stamp)return;
    const copied=[];
    const byId=new Map();
    for(let i=0;i<rows.length;i++){
      const copy={...rows[i]};
      const id=copy.id||copy._id;
      if(!Number.isFinite(copy.x)||!Number.isFinite(copy.y)){
        const previous=id==null?undefined:last?.byId.get(id);
        if(!previous)continue;
        copy.x=previous.x;copy.y=previous.y;
        copy.vx=0;copy.vy=0;
        copy.warp=previous.warp;
      }
      copied.push(copy);
      byId.set(id,copy);
    }
    if(stamped){
      this.arrivals.push({time,lag:time-stamp,stamp});
      while(this.arrivals.length>1&&this.arrivals[0].time<time-JITTER_WINDOW)this.arrivals.shift();
      if(this.offset===undefined)this.offset=time-stamp;
    }
    this.frames.push({rows:copied,byId,time,stamp:stamped?stamp:undefined});
    if(this.frames.length>24)this.frames.shift();
  }
  // Ease the clock offset (fastest delivery seen) and the delay (interval plus
  // the slowest delivery seen) toward their targets without visible jumps.
  adapt(now){
    const first=this.lastNow===undefined,dt=first?0:Math.max(0,Math.min(100,now-this.lastNow));
    if(!first&&dt===0)return;
    this.lastNow=now;
    if(!this.arrivals.length||this.offset===undefined)return;
    let fastest=Infinity,slowest=-Infinity;
    for(const a of this.arrivals){if(a.lag<fastest)fastest=a.lag;if(a.lag>slowest)slowest=a.lag;}
    let interval=50;
    if(this.frames.length>=2){
      const f=this.frames,a=f[0].stamp,b=f[f.length-1].stamp;
      if(Number.isFinite(a)&&Number.isFinite(b)&&b>a)interval=Math.min(120,(b-a)/(f.length-1));
    }
    const wantDelay=Math.max(this.minDelay,Math.min(MAX_DELAY,interval+(slowest-fastest)+10));
    const step=dt*ADAPT_RATE;
    if(first){this.offset=fastest;this.delay=wantDelay;return;}
    // A sudden burst needs room at once; shrinking back is gentle.
    if(wantDelay>this.delay)this.delay=Math.min(wantDelay,this.delay+Math.max(step,(wantDelay-this.delay)*.25));
    else this.delay=Math.max(wantDelay,this.delay-step);
    this.offset+=Math.max(-step,Math.min(step,fastest-this.offset));
  }
  currentDelay(){return this.delay;}
  // Where on each frame's timeline `now` lands: server time when stamped.
  timeline(now){
    const last=this.frames[this.frames.length-1];
    if(last&&Number.isFinite(last.stamp)&&this.offset!==undefined)return {target:now-this.offset-this.delay,key:'stamp'};
    return {target:now-this.delay,key:'time'};
  }
  bracket(now){
    const {target,key}=this.timeline(now);
    let a=this.frames[0],b;
    for(const frame of this.frames){
      const at=Number.isFinite(frame[key])?frame[key]:frame.time;
      if(at<=target)a=frame;else{b=frame;break;}
    }
    const at=f=>Number.isFinite(f[key])?f[key]:f.time;
    return {a,b,target,since:target-at(a),span:b?at(b)-at(a):0};
  }
  // Server time of what sample(now) shows, so a sword pose drawn now can be
  // checked against the enemies where they were on screen.
  stampAt(now){
    if(!this.frames.length)return undefined;
    this.adapt(now);
    const {a,b,since,span}=this.bracket(now);
    if(!Number.isFinite(a.stamp))return undefined;
    if(!b||b===a)return a.stamp+Math.max(0,Math.min(100,since));
    if(!Number.isFinite(b.stamp))return a.stamp;
    const t=Math.max(0,Math.min(1,since/(span||1)));
    return a.stamp+(b.stamp-a.stamp)*t;
  }
  sample(now){
    if(!this.frames.length)return [];
    this.adapt(now);
    const {a,b,since,span}=this.bracket(now);
    if(!b || b===a){
      const ahead=Math.max(0,Math.min(.1,since/1000));
      return a.rows.map(r=>{
        let dx=Number.isFinite(r.vx)?r.vx*ahead:0,dy=Number.isFinite(r.vy)?r.vy*ahead:0;
        if(r.phase==='charge'&&Number.isFinite(r.chargeEndX)&&Number.isFinite(r.chargeEndY)){
          const distance=Math.hypot(r.chargeEndX-r.x,r.chargeEndY-r.y),travel=Math.hypot(dx,dy);
          if(travel>distance){dx=r.chargeEndX-r.x;dy=r.chargeEndY-r.y;}
        }
        const out={...r,x:r.x+dx,y:r.y+dy,angle:r.angle===undefined?undefined:r.angle+(r.angularVelocity??2.7)*ahead,sw_angle:r.sw_angle===undefined?undefined:r.sw_angle-(r.sw_speed||0)*ahead};
        if(Number.isFinite(r.fuseLeft))out.fuseLeft=Math.max(0,r.fuseLeft-ahead*1000);
        if(Number.isFinite(r.hatchLeft))out.hatchLeft=Math.max(0,r.hatchLeft-ahead*1000);
        if(Number.isFinite(r.goldLeft))out.goldLeft=Math.max(0,r.goldLeft-ahead*1000);
        return out;
      });
    }
    const t=Math.max(0,Math.min(1,since/(span || 1)));
    const next=b.byId;
    return a.rows.map(r=>{
      const n=next.get(r.id||r._id);
      if(!n)return Number.isFinite(r.goldLeft)?{...r,goldLeft:Math.max(0,r.goldLeft-Math.max(0,since))}:{...r};
      // A leash warp (server bumps `warp`) snaps to the new spot instead of
      // sliding across the field.
      if((n.warp||0)!==(r.warp||0))return {...n};
      const out={...r,x:r.x+(n.x-r.x)*t,y:r.y+(n.y-r.y)*t};
      for(const field of ['angle','sw_angle','facing'])if(Number.isFinite(r[field])&&Number.isFinite(n[field]))out[field]=r[field]+Math.atan2(Math.sin(n[field]-r[field]),Math.cos(n[field]-r[field]))*t;
      for(const field of ['fuseLeft','hatchLeft','goldLeft']){
        if(Number.isFinite(r[field])&&Number.isFinite(n[field]))out[field]=Math.max(0,r[field]+(n[field]-r[field])*t);
        else if(Number.isFinite(r[field]))out[field]=Math.max(0,r[field]-since);
      }
      for(const field of ['spearExt','tpProgress']){
        if(Number.isFinite(r[field])&&Number.isFinite(n[field]))out[field]=r[field]+(n[field]-r[field])*t;
      }
      if(Number.isFinite(r.aimX)&&Number.isFinite(r.aimY)&&Number.isFinite(n.aimX)&&Number.isFinite(n.aimY)&&(r.aimX||r.aimY)&&(n.aimX||n.aimY)){
        const a0=Math.atan2(r.aimY,r.aimX),a1=Math.atan2(n.aimY,n.aimX);
        const ai=a0+Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0))*t;
        out.aimX=Math.cos(ai);out.aimY=Math.sin(ai);
      }
      return out;
    });
  }
}
