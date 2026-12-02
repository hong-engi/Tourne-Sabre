// Lab 몬스터 탭의 컨셉 묶음: 보스 하나를 중심으로 그 보스의 정예와 예습용 일반 적을 모은다.
// 순서는 런에서 보스가 나오는 순서(bestiary.js BOSSES)와 일반 적 해금 순서(SPECS unlock)를 따른다.
// 새 적을 추가하면 여기 members에 넣는다. 빠진 적은 '미분류' 묶음에 나온다.
export const ENEMY_THEMES=[
  {key:'base',title:'기본 3종',concept:'시작부터 나오는 기본 추격·돌진·사격',members:['stalker','charger','spitter']},
  {key:'swordsaint',title:'1 · 종루의 검성',concept:'검술 · 회전 · 찌르기 · 충격파',members:['swordsaint','duelist','bladedancer','clockJudge','spinner','lancer','pendulum','sickler','clockhand']},
  {key:'forge',title:'2 · 용광로 대포',concept:'화염 · 포격 · 고철 · 열기',members:['forge','smith','scrapper','valveKnight','scrapCaptain','bomber','bellows','roller','salamander','balloon']},
  {key:'rootcrown',title:'3 · 뿌리 왕관',concept:'포자 · 식물 · 속박 · 증식',members:['rootcrown','gardener','bogroot','shroom','seeder','splitter','mite','knotstump','brood']},
  {key:'gatekeeper',title:'4 · 쌍둥이 수문장',concept:'성문 · 방패 교대 · 감옥',members:['gatekeeper','warden','shellback','banner','magnet','skeleton']},
  {key:'maestro',title:'5 · 잔향 악단장',concept:'박자 · 종 · 고리 · 환영',members:['maestro','alchemist','bell','masker','herald','lantern']},
  {key:'stormray',title:'6 · 폭풍 가오리',concept:'비행 · 바람 · 사냥',members:['stormray','flea','hound','galewing','leech']},
  {key:'crab',title:'7 · 이동성채 소라게',concept:'갑각 · 대포 · 엄폐물',members:['crab','sculptor','snail','mender']},
  {key:'centipede',title:'8 · 철갑 지네왕',concept:'다절 갑충 · 철로 질주',members:['centipede','shotbug','railCrawler']},
];
export const themeOf=type=>ENEMY_THEMES.find(t=>t.members.includes(type))||null;
// Groups the shown enemies by theme, keeping each theme's member order; unknown types go last.
export function groupEnemies(types){
  const byType=new Map(types.map(t=>[t.type,t]));
  const groups=ENEMY_THEMES.map(theme=>({key:theme.key,title:theme.title,concept:theme.concept,
    items:theme.members.map(m=>byType.get(m)).filter(Boolean)})).filter(g=>g.items.length);
  const rest=types.filter(t=>!themeOf(t.type));
  if(rest.length)groups.push({key:'other',title:'미분류',concept:'',items:rest});
  return groups;
}
