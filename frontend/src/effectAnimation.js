// Sheet timing is independent of render rate and snapshot refreshes.
function effectFrame(spec,age=0,{left,reduced=false,variant=0,rift=false}={}){
  const frames=spec.frames||1;
  if(spec.mode==='variants')return ((variant%frames)+frames)%frames;
  if(frames===1)return 0;
  if(reduced)return Math.floor((frames-1)/2);
  age=Math.max(0,age);
  if(rift&&Number.isFinite(left)&&age+left>spec.duration){
    if(age<120)return Math.min(1,Math.floor(age/60));
    if(left<120)return Math.min(5,4+Math.floor((120-Math.max(0,left))/60));
    return 2+Math.floor(age/100)%2;
  }
  const duration=spec.mode==='loop'?spec.duration:Number.isFinite(left)?Math.max(1,age+left):spec.duration;
  if(spec.mode==='loop')return Math.floor(age/Math.max(1,duration)*frames)%frames;
  return Math.min(frames-1,Math.floor(age/Math.max(1,duration)*frames));
}
module.exports={effectFrame};
