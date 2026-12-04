'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=process.env.TOURNE_SIM_ROOT||path.resolve(__dirname,'../..');
const {SYNERGIES}=require(path.join(root,'frontend/src/synergies.js'));
const file=process.argv[2]||path.join(__dirname,'out','pick.jsonl');
const rows=fs.readFileSync(file,'utf8').trim().split('\n').map(x=>JSON.parse(x));
const sum=a=>a.reduce((x,y)=>x+y,0);
const pct=(h,n)=>sum(h.slice(n))*100/sum(h);
const mean=h=>h.reduce((s,k,i)=>s+k*i,0)/sum(h);
const BOSS=['2번째(16개)','3번째(25개)','4번째(35개)'];
for (const r of rows) {
  const syn=SYNERGIES.find(s=>s.id===r.target); if (!syn) continue;
  let best=1; for (let n=1;n<64;n++) if (Math.abs(pct(r.hist[2],n)-50)<Math.abs(pct(r.hist[2],best)-50)) best=n;
  console.log(`\n${syn.name} (${syn.id}) 현재 ${syn.tiers.join('/')} · 4번째 보스 50% 지점 ${best}개 ${pct(r.hist[2],best).toFixed(1)}%`);
  r.hist.forEach((h,i)=>console.log(`  ${BOSS[i]} 평균 ${mean(h).toFixed(1)}장 · `+syn.tiers.map(t=>`${t}개 ${pct(h,t).toFixed(1)}%`).join(' · ')));
}
