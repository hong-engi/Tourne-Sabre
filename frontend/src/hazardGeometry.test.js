const {hazardForces}=require('./hazardGeometry');

test('frost slows without stacking, magnets do not add up, and unarmed fields do nothing',()=>{
  const frost={kind:'circle',x:0,y:0,r:50,effect:'slow',force:.7,armIn:0,left:500};
  expect(hazardForces([frost,{...frost,force:.7}],0,0,20).slow).toBe(.7);
  const pull={kind:'circle',x:100,y:0,r:200,effect:'pull',force:150,armIn:0,left:500};
  expect(hazardForces([pull,pull],0,0,20).px).toBe(150);
  expect(hazardForces([{...pull,armIn:200}],0,0,20).px).toBe(0);
});
