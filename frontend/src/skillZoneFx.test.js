const fx=require('./skillZoneFx');
test('charge timing is stable across snapshots and stays within range',()=>{
  const snap={age:600,armIn:200,left:450};
  expect(fx.timing({...snap})).toEqual(fx.timing({...snap}));
  const early=fx.timing({age:200,armIn:600,left:850}),late=fx.timing({age:600,armIn:200,left:450});
  expect(early.charge).toBeGreaterThanOrEqual(0);expect(late.charge).toBeLessThanOrEqual(1);
  expect(late.charge).toBeGreaterThan(early.charge);
  const t=fx.timing({age:1000,armIn:-200,left:50});
  expect(t.progress).toBeGreaterThanOrEqual(0);expect(t.progress).toBeLessThanOrEqual(1);
  expect(t.fade).toBeGreaterThanOrEqual(0);expect(t.fade).toBeLessThanOrEqual(1);
});
