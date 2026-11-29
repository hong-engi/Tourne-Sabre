import {hazardFrame} from './hazardAnimation';

test('flame starts once, loops during both burns, and fades at the actual end',()=>{
  for(const duration of [800,5000]){
    const frame=age=>hazardFrame('flameJet',age,duration-age,false);
    expect([-1,0,45,90,165,240,315,390].map(frame)).toEqual([null,0,1,2,3,4,5,2]);
    expect([duration-100,duration-40,duration+1].map(frame)).toEqual([6,7,null]);
  }
});

test('each root gets six frames during its own active window',()=>{
  const frame=age=>hazardFrame('rootBurst',age,150-age,false);
  expect([-1,0,25,50,75,100,125,150,151].map(frame)).toEqual([null,0,1,2,3,4,5,5,null]);
});

test('resonance loops and reduced motion picks a single readable frame per effect',()=>{
  expect([0,75,150,225,300].map(age=>hazardFrame('resonanceRipple',age,700-age,false))).toEqual([0,1,2,3,0]);
  expect(['flameJet','rootBurst','resonanceRipple'].map(art=>hazardFrame(art,149,1,true))).toEqual([2,3,1]);
  expect(hazardFrame('potionSplash',50,50,false)).toBeNull();
});
