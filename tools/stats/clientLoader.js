// Lets Node require the frontend's ES-module files (skills.js etc.) by
// transforming their import/export syntax to CommonJS with the frontend's Babel.
const fs=require('fs'),path=require('path'),Module=require('module');
const src=path.resolve(__dirname,'../../frontend/src')+path.sep;
const babel=require(path.resolve(__dirname,'../../frontend/node_modules/@babel/core'));
const plugin=require.resolve(path.resolve(__dirname,'../../frontend/node_modules/@babel/plugin-transform-modules-commonjs'));
const load=Module._extensions['.js'];
Module._extensions['.js']=function(module,filename){
  if(!filename.startsWith(src))return load(module,filename);
  const code=fs.readFileSync(filename,'utf8');
  if(!/^\s*(import|export)\s/m.test(code))return load(module,filename);
  const out=babel.transformSync(code,{filename,babelrc:false,configFile:false,plugins:[plugin],sourceType:'module'}).code;
  module._compile(out,filename);
};
