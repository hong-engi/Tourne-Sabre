const {effectFrame}=require('./effectAnimation');
test('one-shot frames fit the actual attack window while loops keep their cadence',()=>{
  const once={frames:4,duration:400,mode:'once'},loop={...once,mode:'loop'};
  expect(effectFrame(once,80,{left:80})).toBe(2);
  expect(effectFrame(once,160,{left:0})).toBe(3);
  expect(effectFrame(loop,500)).toBe(1);
  expect(effectFrame(loop,500,{reduced:true})).toBe(1);
  expect(effectFrame(loop,900,{reduced:true})).toBe(1);
});
test('persistent rifts open, loop in the middle, then close; variants stay fixed',()=>{
  const rift={frames:6,duration:360,mode:'once'};
  expect(effectFrame(rift,60,{left:940,rift:true})).toBe(1);
  expect([2,3]).toContain(effectFrame(rift,500,{left:500,rift:true}));
  expect(effectFrame(rift,960,{left:40,rift:true})).toBe(5);
  expect(effectFrame({frames:4,mode:'variants'},500,{variant:3})).toBe(3);
});
