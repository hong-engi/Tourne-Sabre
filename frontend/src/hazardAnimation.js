export const HAZARD_FRAME_COUNTS={flameJet:8,rootBurst:6,resonanceRipple:4};

export function hazardFrame(art,age,left,reduced){
  if(age<0||left<0)return null;
  if(art==='rootBurst'){
    if(reduced)return 3;
    return Math.min(5,Math.floor(6*age/Math.max(1,age+left)));
  }
  if(art==='resonanceRipple')return reduced?1:Math.floor(age/75)%4;
  if(art==='flameJet'){
    if(reduced)return 2;
    const lead=Math.min(90,(age+left)/4);
    const tail=Math.min(110,(age+left)/4);
    if(age<lead)return age<lead/2?0:1;
    if(left<tail)return left>tail/2?6:7;
    return 2+Math.floor((age-lead)/75)%4;
  }
  return null;
}
