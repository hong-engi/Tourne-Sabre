// CommonJS modules in src (shared with the backend or tools) must stay free of
// syntax the production Babel build turns into helper imports: webpack then treats
// the file as an ES module and `module.exports` throws at startup (blank page).
// Every file that assigns module.exports is checked, so new ones are covered too.
const fs=require('fs');
const path=require('path');
const babel=require('@babel/core');
const commonJs=fs.readdirSync(__dirname)
  .filter(f=>f.endsWith('.js')&&!f.endsWith('.test.js')&&f!=='setupProxy.js'&&f!=='setupTests.js')
  .filter(f=>/module\.exports\s*=/.test(fs.readFileSync(path.join(__dirname,f),'utf8')))
  .map(f=>f.replace(/\.js$/,''));
test('finds the shared CommonJS modules',()=>{
  expect(commonJs).toEqual(expect.arrayContaining(['gameRules','bodyPhysics','enemyWeaponGeometry','playerWeaponGeometry']));
});
test.each(commonJs)('%s needs no Babel helpers in production',name=>{
  const previous=[process.env.BABEL_ENV,process.env.BROWSERSLIST_ENV];process.env.BABEL_ENV=process.env.BROWSERSLIST_ENV='production';
  try {
    const {code}=babel.transformFileSync(require.resolve(`./${name}`),{presets:[require.resolve('babel-preset-react-app')],babelrc:false,configFile:false});
    expect(code).not.toMatch(/@babel\/runtime\/helpers/);
  } finally {[process.env.BABEL_ENV,process.env.BROWSERSLIST_ENV]=previous;}
});
