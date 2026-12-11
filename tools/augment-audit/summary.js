// 감사 결과 전체를 모아 OUTLIERS.md를 만든다: 등급별 분포, 센 카드 전부, 목표의 30% 미만인 약한 카드.
// 사용: node tools/augment-audit/summary.js
const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'audit');
let all=[];for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.json')).sort())all=all.concat(JSON.parse(fs.readFileSync(path.join(dir,f),'utf8')));
const T={silver:'실버',gold:'골드',prismatic:'자수정',transcendent:'초월'},rel=r=>r.power/r.target;
const row=r=>`| ${T[r.tier]} | ${r.name} (\`${r.id}\`) | ${r.power} / ${r.target} | ${r.reason.replace(/\|/g,'/')} |`;
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
let md=`# 증강 감사 결과 요약\n\n${all.length}장. 점수는 RUBRIC.md 기준의 추정치(전체 피해 환산 %)다. \`node tools/augment-audit/summary.js\`로 다시 만든다.\n\n## 등급별 분포\n\n| 등급 | 목표 | 중앙값 | 셈 | 맞음 | 약함 |\n| --- | --- | --- | --- | --- | --- |\n`;
for(const t of Object.keys(T)){const a=all.filter(r=>r.tier===t),n=v=>a.filter(r=>r.verdict===v).length;md+=`| ${T[t]} | ${a[0].target} | ${med(a.map(r=>r.power))} | ${n('strong')} | ${n('ok')} | ${n('weak')} |\n`;}
const strong=all.filter(r=>r.verdict==='strong').sort((a,b)=>rel(b)-rel(a));
md+=`\n## 센 카드 (${strong.length}장, 목표 대비 비율 순)\n\n| 등급 | 카드 | 점수 / 목표 | 근거 |\n| --- | --- | --- | --- |\n`+strong.map(row).join('\n');
const weak=all.filter(r=>rel(r)<.3).sort((a,b)=>rel(a)-rel(b));
md+=`\n\n## 아주 약한 카드 (목표의 30% 미만, ${weak.length}장)\n\n| 등급 | 카드 | 점수 / 목표 | 근거 |\n| --- | --- | --- | --- |\n`+weak.map(row).join('\n')+'\n';
fs.writeFileSync(path.join(__dirname,'OUTLIERS.md'),md);
console.log(md.split('\n').slice(0,12).join('\n'));console.log('strong',strong.length,'veryweak',weak.length);
