import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CoinIcon} from './CoinShower';
import {PixelShardIcon, PixelSealIcon, PixelEssenceIcon} from './MetaTreeModal';
import {AugmentIcon} from './augmentIcon';
import SkillIcon from './SkillIcon';
import {DescIcon} from './DescriptionText';
import {ENEMY_NAMES} from './enemyNames';
import {drawLabPortrait} from './mapdraw';
import PixelCloseIcon from './PixelCloseIcon';
import {DIFFICULTY_LABELS} from './SettingsMenu';
import './run-results.css';
const rules = require('./gameRules');

// 판 끝 결과 창. 기획은 docs/RUN_RESULTS.md.
const SEEN_KEY = 'tourne-sabre-results-seen';
const PAGES = [['summary', '요약'], ['dealt', '준 피해'], ['taken', '받은 피해'], ['fun', '기록']];
const BAR_LIMIT = 10;
const ELEMENTS = {
  smite: ['심판', 'smite'], lightning: ['번개', 'stormTrail'], shock: ['감전', 'stormTrail'],
  burn: ['화상', 'ignite'], bleed: ['출혈', 'bloodSeal'], thorns: ['가시', 'thornCloak'],
};
const ABILITIES = rules.SKILLS.concat(rules.SPELLS);

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const num = value => Math.round(Number(value) || 0).toLocaleString('ko-KR');
function clock(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
function runKey(run) { return `${run.id}:${run.xp}:${run.survivalSeconds}`; }
function seenKey() { try { return window.sessionStorage.getItem(SEEN_KEY); } catch (e) { return null; } }
function markSeen(key) { try { window.sessionStorage.setItem(SEEN_KEY, key); } catch (e) { /* private mode */ } }
const enemyName = type => ENEMY_NAMES[type] || '기타';
const enemyType = key => String(key).split(':')[0];

function findAugment(id) {
  return rules.AUGMENTS.find(a => a.id === id) || rules.AUGMENTS.find(a => a.id === String(id).replace(/\d+$/, ''));
}

// 출처 키(aug:id, skill:id, el:burn, blade, sword)를 이름과 아이콘으로 바꾼다. 같은 이름은 한 줄로 합친다.
function sourceView(key) {
  const at = key.indexOf(':');
  const kind = at < 0 ? key : key.slice(0, at);
  const id = at < 0 ? '' : key.slice(at + 1);
  if (kind === 'aug') {
    const a = findAugment(id);
    return a
      ? {group: `aug:${a.id}`, name: a.name, icon: <AugmentIcon id={a.id} name={a.name} tier={a.tier}/>}
      : {group: key, name: '증강', icon: <DescIcon id="damage"/>};
  }
  if (kind === 'skill') {
    const def = ABILITIES.find(s => s.id === id);
    return {group: key, name: def ? def.name : id, icon: <SkillIcon id={id}/>};
  }
  if (kind === 'el' && ELEMENTS[id]) return {group: key, name: ELEMENTS[id][0], icon: <SkillIcon id={ELEMENTS[id][1]}/>};
  if (kind === 'blade') return {group: key, name: '검기', icon: <SkillIcon id="crescent"/>};
  return {group: 'sword', name: '검 베기', icon: <DescIcon id="sword"/>};
}

// 큰 순서로 위에서 BAR_LIMIT개, 나머지는 한 줄로 합친다.
function barRows(entries) {
  const sorted = entries.filter(row => row.amount > 0).sort((a, b) => b.amount - a.amount);
  const total = sorted.reduce((sum, row) => sum + row.amount, 0);
  const shown = sorted.slice(0, BAR_LIMIT);
  const rest = sorted.slice(BAR_LIMIT);
  if (rest.length) shown.push({key: 'rest', name: `그 밖 ${rest.length}개`, icon: null, amount: rest.reduce((s, r) => s + r.amount, 0)});
  const top = shown.reduce((m, row) => Math.max(m, row.amount), 0);
  return {total, rows: shown.map(row => ({...row, width: top ? row.amount / top : 0, share: total ? row.amount / total : 0}))};
}

export function EnemyPortrait({type, size = 40}) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !type) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d', {alpha: false});
    let alive = true;
    const paint = () => {
      if (!alive) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLabPortrait(ctx, {type}, {width: size, height: size}, paint);
    };
    paint();
    return () => { alive = false; };
  }, [type, size]);
  return <canvas ref={ref} className="run-enemy-portrait" style={{width: size, height: size}} aria-hidden="true"/>;
}

function CountUp({value}) {
  const target = Math.max(0, Math.round(Number(value) || 0));
  const [shown, setShown] = useState(() => (reducedMotion() ? target : 0));
  useEffect(() => {
    if (reducedMotion() || !target) { setShown(target); return undefined; }
    const start = performance.now();
    let frame = 0;
    const step = now => {
      const t = Math.min(1, (now - start) / 700);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return <>{num(shown)}</>;
}

function Bars({rows, label}) {
  if (!rows.length) return <p className="run-results-empty">없음</p>;
  return <ul className="run-bars" aria-label={label}>{rows.map((row, i) =>
    <li key={row.key} className="run-bar" style={{'--i': i}}>
      <span className="run-bar-icon" aria-hidden="true">{row.icon}</span>
      <span className="run-bar-body">
        <span className="run-bar-head"><span className="run-bar-name">{row.name}</span>
          <span className="run-bar-num">{num(row.amount)} <small>{Math.round(row.share * 100)}%</small></span></span>
        <span className="run-bar-track"><span className="run-bar-fill" style={{'--w': `${Math.max(2, row.width * 100)}%`}}/></span>
      </span>
    </li>)}</ul>;
}

function Figures({items}) {
  const shown = items.filter(item => item.value !== undefined && item.value !== null);
  if (!shown.length) return null;
  return <dl className="run-figures">{shown.map(item =>
    <div key={item.label} className="run-figure"><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>;
}

function SummaryPage({run, emblemSword}) {
  const stats = run.stats || {};
  const wallet = run.runWallet || {};
  const death = !run.quit && run.recap && run.recap.deathSource ? enemyType(run.recap.deathSource) : null;
  const meta = [`${num(run.xp)} XP`, DIFFICULTY_LABELS[run.difficulty]].concat(run.revives > 0 ? [`부활 ${run.revives}회`] : []).filter(Boolean);
  const currencies = [
    ['coins', '코인', CoinIcon, run.coinsEarned], ['shards', '에메랄드 결정', PixelShardIcon, wallet.shards],
    ['seals', '보스 인장', PixelSealIcon, wallet.seals], ['essences', '초월 정수', PixelEssenceIcon, wallet.essences],
  ];
  return <>
    <div className="run-results-hero">
      <span className="lobby-emblem run-results-emblem" aria-hidden="true">
        <img className="pixel-sprite" src={emblemSword} alt=""/><img className="pixel-sprite" src={emblemSword} alt=""/>
      </span>
      <h2>Reign Ended</h2>
      {run.newPersonalBest && <span className="run-results-best">신기록</span>}
      <p>{meta.join(' · ')}</p>
    </div>
    <div className="run-big-numbers">
      <div><strong>{clock(run.survivalSeconds)}</strong><span>생존 시간</span></div>
      <div><strong>{run.lv}</strong><span>레벨</span></div>
      <div><strong>{stats.kills === undefined ? '-' : num(stats.kills)}</strong><span>처치</span></div>
    </div>
    <h3 className="run-results-sub">번 재화</h3>
    <ul className="run-currencies">{currencies.map(([key, label, Icon, value]) =>
      <li key={key} className={value > 0 ? '' : 'is-zero'} title={label}>
        <Icon/><strong><CountUp value={value}/></strong><span>{label}</span>
      </li>)}</ul>
    <h3 className="run-results-sub">쓰러뜨린 적</h3>
    {death
      ? <div className="run-killer"><EnemyPortrait type={death} size={56}/><strong>{enemyName(death)}</strong></div>
      : <p className="run-results-empty">{run.quit ? '직접 끝냄' : '없음'}</p>}
  </>;
}

function DealtPage({stats}) {
  const groups = {};
  Object.keys(stats.dealtBySource || {}).forEach(key => {
    const view = sourceView(key);
    const row = groups[view.group] || (groups[view.group] = {key: view.group, name: view.name, icon: view.icon, amount: 0});
    row.amount += Number(stats.dealtBySource[key]) || 0;
  });
  const {rows} = barRows(Object.values(groups));
  return <>
    <Figures items={[
      {label: '준 피해 합계', value: stats.damageDealt === undefined ? undefined : num(stats.damageDealt)},
      {label: '평균 DPS', value: stats.avgDps === undefined ? undefined : num(stats.avgDps)},
      {label: '최고 DPS', value: stats.peakDps === undefined ? undefined : num(stats.peakDps)},
    ]}/>
    <Bars rows={rows} label="출처별 준 피해"/>
  </>;
}

function TakenPage({run, stats}) {
  const byType = {};
  const taken = (run.recap && run.recap.takenBySource) || {};
  Object.keys(taken).forEach(key => {
    const type = enemyType(key);
    const row = byType[type] || (byType[type] = {key: type, name: enemyName(type), icon: <EnemyPortrait type={type} size={32}/>, amount: 0});
    row.amount += Number(taken[key]) || 0;
  });
  const {rows, total} = barRows(Object.values(byType));
  const minHp = Number.isFinite(stats.minHpRatio) ? `${Math.round(stats.minHpRatio * 100)}%` : undefined;
  return <>
    <Figures items={[
      {label: '받은 피해 합계', value: num(stats.damageTaken === undefined ? total : stats.damageTaken)},
      {label: '보호막으로 막음', value: stats.shieldAbsorbed > 0 ? num(stats.shieldAbsorbed) : undefined},
      {label: '흡혈 회복', value: stats.healFromAttacks > 0 ? num(stats.healFromAttacks) : undefined},
    ]}/>
    <Bars rows={rows} label="적별 받은 피해"/>
    <Figures items={[
      {label: '가장 낮았던 체력', value: minHp},
      {label: '체력 30% 아래로 버틴 시간', value: stats.lowHpSec > 0 ? clock(stats.lowHpSec) : undefined},
    ]}/>
  </>;
}

function FunPage({stats}) {
  const kills = stats.killsByType || {};
  const favorite = Object.keys(kills).sort((a, b) => kills[b] - kills[a])[0];
  const bosses = stats.bosses || [];
  const spells = Object.keys(stats.spellsCast || {}).filter(id => stats.spellsCast[id] > 0);
  const noHit = bosses.filter(b => b.hitsTaken === 0).length;
  const plain = [
    ['분당 처치', stats.killsPerMin > 0 ? stats.killsPerMin : null],
    ['튕겨낸 투사체', stats.projectilesDeflected > 0 ? num(stats.projectilesDeflected) : null],
    ['최고 위협 단계', stats.peakThreat > 0 ? stats.peakThreat : null],
    ['한 번에 둘러싼 적', stats.peakNearby > 0 ? `${num(stats.peakNearby)}마리` : null],
    ['변종 처치', stats.variantsKilled > 0 ? `${num(stats.variantsKilled)}마리` : null],
    ['받은 공격', stats.hitsTaken > 0 ? `${num(stats.hitsTaken)}번` : null],
  ].filter(([, value]) => value !== null);
  if (!favorite && !bosses.length && !spells.length && !plain.length) return <p className="run-results-empty">없음</p>;
  return <div className="run-fun-grid">
    {favorite && <div className="run-fun-card run-fun-wide">
      <EnemyPortrait type={favorite} size={48}/>
      <span><small>가장 많이 잡은 적</small><strong>{enemyName(favorite)}</strong> {num(kills[favorite])}마리</span>
    </div>}
    {bosses.length > 0 && <div className="run-fun-card run-fun-wide run-fun-bosses">
      <small>잡은 보스{noHit > 0 ? ` · 맞지 않고 잡음 ${noHit}` : ''}</small>
      <ul>{bosses.map((boss, i) => <li key={`${boss.type}-${i}`}>
        <EnemyPortrait type={boss.type} size={40}/><span>{enemyName(boss.type)}</span><strong>{clock(boss.durationSec)}</strong>
      </li>)}</ul>
    </div>}
    {spells.length > 0 && <div className="run-fun-card run-fun-wide run-fun-spells">
      <small>주문 시전</small>
      <ul>{spells.map(id => <li key={id}><span className="run-bar-icon" aria-hidden="true"><SkillIcon id={id}/></span>
        <span>{(ABILITIES.find(s => s.id === id) || {}).name || id}</span><strong>{num(stats.spellsCast[id])}번</strong></li>)}</ul>
    </div>}
    {plain.map(([label, value]) => <div key={label} className="run-fun-card"><small>{label}</small><strong>{value}</strong></div>)}
  </div>;
}

function ResultsWindow({run, emblemSword, onClose}) {
  const [page, setPage] = useState('summary');
  const stats = run.stats || {};
  useEffect(() => {
    const onKey = event => {
      if (event.key !== 'Escape' && event.code !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  let body = <SummaryPage run={run} emblemSword={emblemSword}/>;
  if (page === 'dealt') body = <DealtPage stats={stats}/>;
  if (page === 'taken') body = <TakenPage run={run} stats={stats}/>;
  if (page === 'fun') body = <FunPage stats={stats}/>;
  return createPortal(<div className="run-results-overlay" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="run-results" role="dialog" aria-modal="true" aria-label="판 결과">
      <button type="button" className="meta-close-btn run-results-close" onClick={onClose} aria-label="닫기" title="닫기"><PixelCloseIcon/></button>
      <div className="run-results-tabs" role="tablist" aria-label="결과 보기">
        {PAGES.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={page === id}
          className={`run-results-tab${page === id ? ' is-active' : ''}`} onClick={() => setPage(id)}>{label}</button>)}
      </div>
      <div key={page} className="run-results-page" role="tabpanel">{body}</div>
    </section>
  </div>, document.body);
}

// 로비 카드에 남는 한 줄 요약과 "결과 보기" 버튼. 판이 끝난 뒤 처음 로비에 오면 결과 창을 한 번 연다.
export default function RunResults({run, emblemSword}) {
  const key = runKey(run);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (run.dps || seenKey() === key) return;
    markSeen(key);
    setOpen(true);
  }, [key, run.dps]);
  const wallet = run.runWallet || {};
  const gained = [['결정', wallet.shards], ['인장', wallet.seals], ['정수', wallet.essences]].filter(([, n]) => n > 0)
    .map(([label, n]) => `${label} +${n}`);
  const line = [`Level ${run.lv}`, `${run.xp}XP`].concat(Number.isFinite(run.survivalSeconds) ? [clock(run.survivalSeconds)] : [], gained);
  return <>
    <p className="run-summary" role="status">{line.join(' | ')}</p>
    <button type="button" className="mode-switch-btn run-results-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>결과 보기</button>
    {open && <ResultsWindow run={run} emblemSword={emblemSword} onClose={() => setOpen(false)}/>}
  </>;
}
