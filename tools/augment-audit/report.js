// 감사 결과에서 범위를 벗어난 카드만 출력한다. 사용: node tools/augment-audit/report.js [배치번호...]
const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'audit');
const pick=process.argv.slice(2).map(n=>String(n).padStart(2,'0'));
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort()){
  if(pick.length&&!pick.includes(f.slice(0,2)))continue;
  const rows=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')).filter(r=>r.verdict!=='ok').sort((a,b)=>b.gap-a.gap);
  console.log(`# ${f}`);rows.forEach(r=>console.log(`${r.verdict}\t${r.tier}\t${r.power}/${r.target}\t${r.name}(${r.id})\t${r.reason}`));
}
