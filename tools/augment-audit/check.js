// 감사 결과가 입력과 맞는지 확인하고 verdict·gap을 기준표대로 다시 계산한다. 사용: node tools/augment-audit/check.js [--fix]
const fs=require('fs'),path=require('path');
const RANGE={silver:[10,8,12],gold:[15,13,18],prismatic:[25,22,30],transcendent:[50,40,60]};
const inDir=path.join(__dirname,'input'),outDir=path.join(__dirname,'audit'),fix=process.argv.includes('--fix');
let missing=[],bad=0,done=0;
for(const f of fs.readdirSync(inDir).filter(f=>f.endsWith('.json')).sort()){
  const input=JSON.parse(fs.readFileSync(path.join(inDir,f),'utf8')),o=path.join(outDir,f);
  if(!fs.existsSync(o)){missing.push(f);continue;}
  let rows;try{rows=JSON.parse(fs.readFileSync(o,'utf8'));}catch(e){console.log(f,'JSON 오류');bad++;continue;}
  const byId=new Map(rows.map(r=>[r.id,r])),fixed=[];
  for(const a of input){
    const r=byId.get(a.id);if(!r||!Number.isFinite(r.power)){console.log(f,'빠짐',a.id);bad++;continue;}
    const [t,lo,hi]=RANGE[a.tier];
    fixed.push({...r,name:a.name,tier:a.tier,target:t,gap:Math.round(r.power-t),verdict:r.power>hi?'strong':r.power<lo?'weak':'ok'});
  }
  if(fix)fs.writeFileSync(o,JSON.stringify(fixed,null,1));
  done+=fixed.length;
}
console.log('완료',done,'장, 빠진 배치',missing.join(' ')||'없음','오류',bad);
