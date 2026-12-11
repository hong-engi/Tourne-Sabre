// 증강 수치 감사용 입력을 만든다: 폐기·학습 카드를 뺀 증강을 정의 순서대로 20장씩 나눈다.
// 사용: node tools/augment-audit/build.js  →  tools/augment-audit/input/NN.json
const fs=require('fs'),path=require('path');
const R=require('../../frontend/src/gameRules.js');
const out=path.join(__dirname,'input');fs.mkdirSync(out,{recursive:true});
const strip=s=>String(s||'').replace(/\{(\w+)=([^}]*)\}/g,'[$1 $2]').replace(/\{(\w+)\}/g,'[$1]');
const list=R.AUGMENTS.filter(a=>!R.RETIRED.has(a.id)&&!a.learn).map(a=>({
  id:a.id,name:a.name,tier:a.tier,
  requires:a.requires||a.needsAll||a.needsAugment||a.requiresAll||null,
  vals:a.vals||{},text:strip(a.description)}));
const SIZE=20;
for(let i=0;i*SIZE<list.length;i++)fs.writeFileSync(path.join(out,String(i+1).padStart(2,'0')+'.json'),JSON.stringify(list.slice(i*SIZE,i*SIZE+SIZE),null,1));
console.log(list.length,'augments,',Math.ceil(list.length/SIZE),'batches');
