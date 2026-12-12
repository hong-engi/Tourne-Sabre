import React, {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {CoinIcon} from './CoinShower';
import {PixelShardIcon, PixelSealIcon, PixelEssenceIcon} from './MetaTreeModal';
import {AugmentIcon} from './augmentIcon';
import {AugmentTooltip, useAnchoredPopup} from './AugmentPicker';
import SkillIcon from './SkillIcon';
import SkillTooltip from './SkillTooltip';
import {DescIcon} from './DescriptionText';
import {ENEMY_NAMES} from './enemyNames';
import {drawLabPortrait} from './mapdraw';
import PixelCloseIcon from './PixelCloseIcon';
import {DIFFICULTY_LABELS} from './SettingsMenu';
import './run-results.css';
const rules = require('./gameRules');

// 판 끝 결과 창. 기획은 docs/RUN_RESULTS.md.
const PAGES = [['summary', '요약'], ['dealt', '준 피해'], ['taken', '받은 피해'], ['fun', '기록']];
const BAR_LIMIT = 6;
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
const enemyName = type => ENEMY_NAMES[type] || '기타';
const enemyType = key => String(key).split(':')[0];

function findAugment(id) {
  return rules.AUGMENTS.find(a => a.id === id) || rules.AUGMENTS.find(a => a.id === String(id).replace(/\d+$/, ''));
}

function closeCallCount(stats) {
  if (!stats || stats.closeCalls === undefined || stats.closeCalls === null) return 0;
  return typeof stats.closeCalls === 'object' ? (Number(stats.closeCalls.count) || 0) : (Number(stats.closeCalls) || 0);
}

function computeRunTitle(run, stats) {
  if (!run || !run.stats) return null;
  const bosses = stats.bosses || [];
  const noHit = bosses.filter(b => b.hitsTaken === 0).length;
  const closeCalls = closeCallCount(stats);
  const afterRevive = stats.afterRevive || {};
  const transcendent = stats.highTierAugs && stats.highTierAugs.transcendent;
  const multiKill = stats.bestMultiKill && stats.bestMultiKill.count;
  const prevented = (stats.shieldAbsorbed || 0) + (stats.mitigatedDamage || 0);
  if (noHit >= 1) return {
    name: noHit >= 2 ? '완벽주의 보스 학살자' : '무결점 보스 사냥꾼',
    description: `공격에 한 번도 맞지 않고 보스 ${num(noHit)}마리를 처치했습니다.`,
  };
  if (afterRevive.bosses >= 1 || afterRevive.survivalSec >= 120) return {
    name: '불굴의 역전 검사',
    description: afterRevive.bosses >= 1
      ? `부활한 뒤 보스 ${num(afterRevive.bosses)}마리를 처치했습니다.`
      : '부활한 뒤 2분 이상 살아남았습니다.',
  };
  if (transcendent >= 2) return {name: '초월을 품은 검객', description: `초월 증강을 ${num(transcendent)}개 얻었습니다.`};
  if (multiKill >= 12) return {name: '1초의 학살자', description: `1초 안에 적 ${num(multiKill)}마리를 처치했습니다.`};
  if (closeCalls >= 3) return {name: '죽음의 문턱에서 돌아온 자', description: `낮은 체력으로 죽을 고비를 ${num(closeCalls)}번 넘겼습니다.`};
  if (stats.maxHit && stats.maxHit.damage >= 5000) return {name: '일격필살의 달인', description: `한 번의 타격으로 ${num(stats.maxHit.damage)}의 피해를 줬습니다.`};
  if (stats.projectilesDeflected >= 30) return {name: '탄막을 가르는 자', description: `적의 투사체를 ${num(stats.projectilesDeflected)}발 튕겨냈습니다.`};
  if (prevented >= 3000) return {name: '철벽의 수호자', description: `보호막과 피해 감소로 총 ${num(prevented)}의 피해를 막았습니다.`};
  if (stats.totalMovedPx >= 40000) return {name: '전장의 마라토너', description: `전장에서 총 ${num(stats.totalMovedPx)}px를 이동했습니다.`};
  if (multiKill >= 5) return {name: '순간 섬멸자', description: `1초 안에 적 ${num(multiKill)}마리를 처치했습니다.`};
  if (closeCalls >= 1) return {name: '벼랑 끝 생존자', description: `낮은 체력으로 죽을 고비를 ${num(closeCalls)}번 넘겼습니다.`};
  if (stats.kills >= 300) return {name: '폭풍의 검무', description: `이번 판에 적 ${num(stats.kills)}마리를 처치했습니다.`};
  if (bosses.length >= 1) return {name: '보스 사냥꾼', description: `이번 판에 보스 ${num(bosses.length)}마리를 처치했습니다.`};
  if (run.survivalSeconds >= 300) return {name: '끈질긴 생존자', description: '전장에서 5분 이상 버텼습니다.'};
  if (stats.kills >= 50) return {name: '전장의 검객', description: `이번 판에 적 ${num(stats.kills)}마리를 처치했습니다.`};
  return {name: '검을 든 도전자', description: '전장에 도전한 기사에게 주어지는 기본 칭호입니다.'};
}

// 출처 키(aug:id, skill:id, el:burn, blade, sword)를 이름과 아이콘으로 바꾼다. 같은 이름은 한 줄로 합친다.
function sourceView(key) {
  const at = key.indexOf(':');
  const kind = at < 0 ? key : key.slice(0, at);
  const id = at < 0 ? '' : key.slice(at + 1);
  if (kind === 'aug') {
    const a = findAugment(id);
    if (a) return {group: `aug:${a.id}`, name: a.name, icon: <AugmentIcon id={a.id} name={a.name} tier={a.tier}/>};
    const def = ABILITIES.find(s => s.id === id);
    if (def) return {group: `skill:${def.id}`, name: def.name, icon: <SkillIcon id={def.id}/>};
    return {group: key, name: '증강', icon: <DescIcon id="damage"/>};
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

const RUN_BUILD_TOOLTIP_ID = 'run-build-tooltip';

function RunBuildRow({label, ids, getDefinition, ability, popup, dialogRef}) {
  const counts = new Map();
  ids.forEach(id => counts.set(id, (counts.get(id) || 0) + 1));
  const entries = Array.from(counts, ([id, count]) => ({id, count, def: getDefinition(id)}))
    .filter(({def}) => def);
  if (!entries.length) return null;

  const {openId, pos, popupRef, setAnchorRef, setSelectedId} = popup;
  const keyFor = id => `${label}:${id}`;
  const shown = entries.find(({id}) => keyFor(id) === openId);
  return <>
    <h3 className="run-results-sub">{label}</h3>
    <ul className="run-build-items" aria-label={label}>
      {entries.map(({id, count, def}) => {
        const key = keyFor(id);
        const open = key === openId;
        return <li key={id}>
          <button type="button" ref={setAnchorRef(key)} aria-expanded={open}
            aria-controls={open ? RUN_BUILD_TOOLTIP_ID : undefined}
            aria-describedby={open && ability ? RUN_BUILD_TOOLTIP_ID : undefined}
            onClick={() => setSelectedId(selected => selected === key ? null : key)}>
            <span className="run-bar-icon" aria-hidden="true">
              {ability ? <SkillIcon id={def.icon || id}/> : <AugmentIcon id={id} tier={def.tier}/>}
            </span>
            <span>{def.name}</span>
            {count > 1 && <strong className="run-build-count">×{count}</strong>}
          </button>
        </li>;
      })}
    </ul>
    {shown && pos && dialogRef.current && createPortal(ability
      ? <div ref={popupRef} className={`run-build-tooltip run-build-skill-detail${pos.above ? ' above' : ''}`}
          style={{left: pos.left, top: pos.top}}>
          <SkillTooltip id={RUN_BUILD_TOOLTIP_ID} description={shown.def.description} cooldown={shown.def.cooldown}/>
        </div>
      : <AugmentTooltip id={RUN_BUILD_TOOLTIP_ID} augment={shown.def} description={shown.def.description}
          count={shown.count > 1 && <strong className="run-build-count">×{shown.count}</strong>}
          pos={pos} pinned popupRef={popupRef} className="run-build-tooltip"/>,
    dialogRef.current)}
  </>;
}

function SummaryPage({run, emblemSword, popup, dialogRef}) {
  const stats = run.stats || {};
  const wallet = run.runWallet || {};
  const {originBlessings = [], skills = [], spells = [], augments = []} = run.build || {};
  const death = !run.quit && run.recap && run.recap.deathSource ? enemyType(run.recap.deathSource) : null;
  const runTitle = computeRunTitle(run, stats);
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
      {runTitle && <span className="run-results-ribbon">{runTitle.name}</span>}
      <p>{meta.join(' · ')}</p>
      {!run.stats && <p className="run-results-note">이 판은 이전 버전에서 끝나 자세한 기록이 없어요</p>}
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
    <div ref={popup.rootRef}>
      <RunBuildRow label="기원의 별 축복" ids={originBlessings} getDefinition={id => rules.ORIGIN_BLESSINGS[id]} popup={popup} dialogRef={dialogRef}/>
      <RunBuildRow label="스킬·주문" ids={Array.from(new Set(skills.concat(spells)))} getDefinition={id => ABILITIES.find(def => def.id === id)} ability popup={popup} dialogRef={dialogRef}/>
      <RunBuildRow label="획득한 증강" ids={augments.filter(id => !id.startsWith(rules.LEARN_PREFIX))} getDefinition={findAugment} popup={popup} dialogRef={dialogRef}/>
    </div>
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
      {label: '방어·감쇄', value: stats.mitigatedDamage > 0 ? num(stats.mitigatedDamage) : undefined},
      {label: '흡혈 회복', value: stats.healFromAttacks > 0 ? num(stats.healFromAttacks) : undefined},
      {label: '최저 체력', value: minHp},
      {label: '체력 30% 미만', value: stats.lowHpSec > 0 ? clock(stats.lowHpSec) : undefined},
    ]}/>
    <Bars rows={rows} label="적별 받은 피해"/>
  </>;
}

const MELEE_SOURCES = new Set([
  'sword', 'skill:thrust', 'skill:reverse', 'skill:giant', 'skill:accel',
  'skill:blink', 'skill:twinBlade', 'skill:iaido', 'skill:parryStance',
]);
const BOSS_TYPES = new Set([
  'gatekeeper', 'swordsaint', 'rootcrown', 'forge', 'stormray', 'maestro', 'crab', 'centipede', 'boss',
]);
const FUN_PAGE_SIZE = 5;

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicShuffle(items, seedStr) {
  const arr = items.slice();
  const rand = mulberry32(hashSeed(seedStr || '0'));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function abilityName(id) {
  const found = ABILITIES.find(s => s.id === id);
  return found ? found.name : id;
}

function analyzeDealt(stats) {
  const dealtMap = stats.dealtBySource || {};
  let total = 0, melee = 0, dot = 0, topKey = null, topVal = 0, nonZeroCount = 0;
  for (const k of Object.keys(dealtMap)) {
    const v = Number(dealtMap[k]) || 0;
    if (v <= 0) continue;
    nonZeroCount++;
    total += v;
    if (MELEE_SOURCES.has(k)) melee += v;
    if (k === 'el:burn' || k === 'el:bleed') dot += v;
    if (v > topVal) { topVal = v; topKey = k; }
  }
  return {
    total,
    meleePct: total > 0 ? Math.round((melee / total) * 100) : 0,
    dotPct: total > 0 ? Math.round((dot / total) * 100) : 0,
    dotDmg: Math.round(dot),
    topKey,
    topPct: total > 0 ? Math.round((topVal / total) * 100) : 0,
    sourceCount: nonZeroCount,
  };
}

function computePlaystyleTags(run, stats, dealtInfo) {
  const tags = [];
  const push = tag => { if (tag && tags.indexOf(tag) < 0 && tags.length < 3) tags.push(tag); };
  const bosses = stats.bosses || [];
  const noHit = bosses.filter(b => b.hitsTaken === 0).length;
  const closeCalls = closeCallCount(stats);
  const blocked = (Number(stats.shieldAbsorbed) || 0) + (Number(stats.mitigatedDamage) || 0);
  if (stats.stillRatio >= 30) push('말뚝 장인');
  else if (stats.totalMovedPx >= 35000) push('마라톤 카이팅');
  else if (stats.sprintSec >= 20) push('질주 본능');
  if (stats.highRiskAugs && stats.highRiskAugs.length > 0) push('유리 대포');
  if (noHit >= 1) push('무결점 사냥꾼');
  else if (bosses.length >= 2) push('보스 헌터');
  if (closeCalls >= 2 || (stats.nearDeathKills || 0) >= 2) push('딸피 장인');
  if (stats.critStats && stats.critStats.rate >= 45) push('치명 광신도');
  if (dealtInfo.total > 0) {
    if (dealtInfo.dotPct >= 20) push('지속 피해꾼');
    else if (dealtInfo.meleePct >= 75) push('근접 검술');
    else if (dealtInfo.meleePct <= 35) push('원거리 장인');
  }
  if (blocked >= 2500) push('철벽 방어');
  if (stats.projectilesDeflected >= 20) push('탄막 분쇄자');
  if (stats.comboAugs && stats.comboAugs.length >= 2) push('융합 설계자');
  if (dealtInfo.topPct >= 60) push('외길 검객');
  else if (dealtInfo.sourceCount >= 5 && dealtInfo.topPct <= 25) push('백화점 빌드');
  if (stats.arenaPositioning) {
    if (stats.arenaPositioning.centerPct >= 70) push('중앙 점령자');
    else if (stats.arenaPositioning.outerPct >= 70) push('외곽 순찰자');
  }
  if (stats.topSynergies && stats.topSynergies.some(s => s.tier >= 4)) push('시너지 수집가');
  if (stats.maxHit && stats.maxHit.damage >= 3000) push('일격필살');
  if (tags.length === 0) {
    if ((stats.kills || 0) >= 100) push('전장의 검객');
    if ((run.survivalSeconds || 0) >= 180) push('끈질긴 생존');
    if (tags.length === 0) push('검의 도전자');
  }
  return tags;
}

function FunPage({run, stats}) {
  const seedKey = runKey(run);
  const [batch, setBatch] = useState(0);
  useEffect(() => { setBatch(0); }, [seedKey]);

  const runTitle = computeRunTitle(run, stats);
  const dealtInfo = analyzeDealt(stats);
  const playstyleTags = computePlaystyleTags(run, stats, dealtInfo);

  const kills = stats.killsByType || {};
  const favorite = Object.keys(kills).filter(k => kills[k] > 0).sort((a, b) => kills[b] - kills[a])[0];
  const maxHitView = stats.maxHit && stats.maxHit.damage > 0 ? sourceView(stats.maxHit.source || 'sword') : null;
  const worstType = stats.worstHit && stats.worstHit.damage > 0 ? enemyType(stats.worstHit.source) : null;
  const nemesis = stats.nemesis && stats.nemesis.hits >= 3 ? stats.nemesis : null;
  const bosses = stats.bosses || [];
  const spells = Object.keys(stats.spellsCast || {}).filter(id => stats.spellsCast[id] > 0);
  const noHit = bosses.filter(b => b.hitsTaken === 0).length;
  const closeCalls = closeCallCount(stats);
  const htParts = [];
  if (stats.highTierAugs) {
    if (stats.highTierAugs.transcendent > 0) htParts.push(`초월 ${num(stats.highTierAugs.transcendent)}`);
    if (stats.highTierAugs.prismatic > 0) htParts.push(`자수정 ${num(stats.highTierAugs.prismatic)}`);
  }
  const ar = stats.afterRevive;
  const reviveText = ar && ar.survivalSec > 0
    ? `+${clock(ar.survivalSec)}${ar.bosses > 0 ? ` · 보스 ${num(ar.bosses)}` : ''}`
    : null;

  // Client-derived Phase 2 metrics
  const shieldEff = (stats.shieldGained >= 100 && stats.shieldAbsorbed > 0)
    ? Math.min(100, Math.round((stats.shieldAbsorbed / stats.shieldGained) * 100))
    : null;
  const bossTimeSec = bosses.reduce((a, b) => a + (Number(b.durationSec) || 0), 0);
  const totalSec = Number(run.survivalSeconds) || Number(stats.durationSec) || 0;
  const bossTimePct = (bossTimeSec > 0 && totalSec > 0) ? Math.min(100, Math.round((bossTimeSec / totalSec) * 100)) : 0;

  const bossTypeSet = new Set(BOSS_TYPES);
  for (const b of bosses) if (b && b.type) bossTypeSet.add(b.type);
  const takenMap = (run.recap && run.recap.takenBySource) || {};
  let bossTaken = 0, mobTaken = 0;
  for (const k of Object.keys(takenMap)) {
    const v = Number(takenMap[k]) || 0;
    if (v <= 0) continue;
    const t = enemyType(k);
    if (t && bossTypeSet.has(t)) bossTaken += v;
    else mobTaken += v;
  }
  const totalTakenForSplit = bossTaken + mobTaken;
  const bossTakenPct = (bossTaken > 0 && totalTakenForSplit > 0) ? Math.round((bossTaken / totalTakenForSplit) * 100) : null;

  let oneTrickLabel = null, oneTrickValue = null;
  if (dealtInfo.total > 0) {
    if (dealtInfo.topPct >= 60 && dealtInfo.topKey) {
      oneTrickLabel = '외길 검객';
      oneTrickValue = `${sourceView(dealtInfo.topKey).name} ${dealtInfo.topPct}%`;
    } else if (dealtInfo.sourceCount >= 5 && dealtInfo.topPct <= 25) {
      oneTrickLabel = '백화점 빌드';
      oneTrickValue = `${dealtInfo.sourceCount}종 분산 (최대 ${dealtInfo.topPct}%)`;
    }
  }

  // Build candidate pool of all eligible fun cards
  const pool = [];
  const addPlain = (key, label, value, danger = false) => {
    if (value === null || value === undefined) return;
    pool.push({
      key,
      node: <div key={key} className="run-fun-card">
        <small>{label}</small>
        <strong className={danger ? 'is-danger' : undefined}>{value}</strong>
      </div>,
    });
  };
  const addWide = (key, node) => pool.push({ key, node });

  // Existing + Phase 1 rich cards
  if (maxHitView) {
    addWide('maxHit', <div key="maxHit" className="run-fun-card run-fun-wide">
      <span className="run-fun-icon" aria-hidden="true">{maxHitView.icon}</span>
      <span><small>최고의 한 방</small><strong>{num(stats.maxHit.damage)}</strong> {maxHitView.name}</span>
    </div>);
  }
  if (favorite) {
    addWide('favorite', <div key="favorite" className="run-fun-card run-fun-wide">
      <EnemyPortrait type={favorite} size={48}/>
      <span><small>가장 많이 잡은 적</small><strong>{enemyName(favorite)}</strong> {num(kills[favorite])}마리</span>
    </div>);
  }
  if (worstType) {
    addWide('worstHit', <div key="worstHit" className="run-fun-card run-fun-wide">
      <EnemyPortrait type={worstType} size={44}/>
      <span><small>가장 아팠던 한 방</small><strong className="is-danger">{num(stats.worstHit.damage)}</strong> {enemyName(worstType)}</span>
    </div>);
  }
  if (nemesis) {
    addWide('nemesis', <div key="nemesis" className="run-fun-card run-fun-wide">
      <EnemyPortrait type={nemesis.type} size={44}/>
      <span><small>제일 얄미운 숙적</small><strong className="is-danger">{enemyName(nemesis.type)}</strong> {num(nemesis.hits)}번 피격</span>
    </div>);
  }
  if (bosses.length > 0) {
    addWide('bosses', <div key="bosses" className="run-fun-card run-fun-wide run-fun-bosses">
      <small>잡은 보스{noHit > 0 ? ` · 맞지 않고 잡음 ${noHit}` : ''}</small>
      <ul>{bosses.map((boss, i) => <li key={`${boss.type}-${i}`}>
        <EnemyPortrait type={boss.type} size={40}/><span>{enemyName(boss.type)}</span><strong>{clock(boss.durationSec)}</strong>
      </li>)}</ul>
    </div>);
  }
  if (spells.length > 0) {
    addWide('spells', <div key="spells" className="run-fun-card run-fun-wide run-fun-spells">
      <small>주문 시전</small>
      <ul>{spells.map(id => <li key={id}><span className="run-bar-icon" aria-hidden="true"><SkillIcon id={id}/></span>
        <span>{abilityName(id)}</span><strong>{num(stats.spellsCast[id])}번</strong></li>)}</ul>
    </div>);
  }

  // Phase 2 rich cards
  if (stats.biggestOverkill && stats.biggestOverkill.damage > 0) {
    const ok = stats.biggestOverkill;
    const okView = sourceView(ok.source || 'sword');
    addWide('biggestOverkill', <div key="biggestOverkill" className="run-fun-card run-fun-wide">
      {ok.enemyType ? <EnemyPortrait type={ok.enemyType} size={44}/> : <span className="run-fun-icon" aria-hidden="true">{okView.icon}</span>}
      <span><small>최대 과잉 살상</small><strong>{num(ok.damage)} 피해</strong> 남은 HP {num(ok.preHp)} ({ok.enemyType ? enemyName(ok.enemyType) : okView.name})</span>
    </div>);
  }
  if (stats.turningPointAug && stats.turningPointAug.gainPct >= 30) {
    const tp = stats.turningPointAug;
    addWide('turningPointAug', <div key="turningPointAug" className="run-fun-card run-fun-wide">
      <span className="run-fun-icon" aria-hidden="true"><AugmentIcon id={tp.id}/></span>
      <span><small>화력 전환점 증강</small><strong>{tp.name}</strong> 획득 후 DPS +{num(tp.gainPct)}%</span>
    </div>);
  }
  if (stats.favoriteSkillAug && stats.favoriteSkillAug.count >= 2) {
    const fav = stats.favoriteSkillAug;
    addWide('favoriteSkillAug', <div key="favoriteSkillAug" className="run-fun-card run-fun-wide">
      <span className="run-fun-icon" aria-hidden="true"><SkillIcon id={fav.id}/></span>
      <span><small>최애 스킬 몰빵</small><strong>{abilityName(fav.id)}</strong> 전용 증강 {num(fav.count)}개</span>
    </div>);
  }
  if (stats.maxSingleAttackHits && stats.maxSingleAttackHits.count >= 5) {
    const ms = stats.maxSingleAttackHits;
    const msView = sourceView(ms.source || 'sword');
    addWide('maxSingleAttackHits', <div key="maxSingleAttackHits" className="run-fun-card run-fun-wide">
      <span className="run-fun-icon" aria-hidden="true">{msView.icon}</span>
      <span><small>한 번에 최다 적중</small><strong>{num(ms.count)}명 동시 타격</strong> {msView.name}</span>
    </div>);
  }
  if (stats.comboAugs && stats.comboAugs.length > 0) {
    addWide('comboAugs', <div key="comboAugs" className="run-fun-card run-fun-wide">
      <span><small>완성한 융합 증강 ({num(stats.comboAugs.length)}개)</small><strong>{stats.comboAugs.join(' · ')}</strong></span>
    </div>);
  }
  if (stats.highRiskAugs && stats.highRiskAugs.length > 0) {
    addWide('highRiskAugs', <div key="highRiskAugs" className="run-fun-card run-fun-wide">
      <span><small>하이리스크 도전</small><strong className="is-danger">{stats.highRiskAugs.join(' · ')}</strong></span>
    </div>);
  }
  if (stats.peakNearbyTypes && stats.peakNearbyTypes.length > 0 && stats.peakNearby >= 5) {
    const desc = stats.peakNearbyTypes.map(item => `${enemyName(item.type)} ${num(item.count)}`).join(' · ');
    addWide('peakNearbyTypes', <div key="peakNearbyTypes" className="run-fun-card run-fun-wide">
      <EnemyPortrait type={stats.peakNearbyTypes[0].type} size={44}/>
      <span><small>최다 포위 순간 구성</small><strong>{num(stats.peakNearby)}마리 포위</strong> {desc}</span>
    </div>);
  }
  if (stats.deathReceipt && stats.deathReceipt.length >= 2 && !run.quit) {
    addWide('deathReceipt', <div key="deathReceipt" className="run-fun-card run-fun-wide run-fun-receipt">
      <small>사망 영수증 (최후 3초)</small>
      <ul>{stats.deathReceipt.map((item, i) => {
        const t = enemyType(item.source);
        return <li key={`${item.source}-${i}`}>
          <span>{t ? enemyName(t) : item.source}</span>
          <strong className="is-danger">-{num(item.damage)}</strong>
        </li>;
      })}</ul>
    </div>);
  }

  // Existing + Phase 1 plain cards
  addPlain('bestMultiKill', '1초 최다 처치', stats.bestMultiKill && stats.bestMultiKill.count >= 3 ? `${num(stats.bestMultiKill.count)}마리 (${clock(stats.bestMultiKill.atSec)})` : null);
  addPlain('closeCalls', '딸피 생환', closeCalls > 0 ? `${num(closeCalls)}회` : null);
  addPlain('highTierAugs', '고등급 증강 수확', htParts.length ? htParts.join(' · ') : null);
  addPlain('afterRevive', '부활 뒤 역전극', reviveText);
  addPlain('totalMovedPx', '총 이동 거리', stats.totalMovedPx > 0 ? `${num(stats.totalMovedPx)}px` : null);
  addPlain('killsPerMin', '분당 처치', stats.killsPerMin > 0 ? stats.killsPerMin : null);
  addPlain('projectilesDeflected', '튕겨낸 투사체', stats.projectilesDeflected > 0 ? num(stats.projectilesDeflected) : null);
  addPlain('peakThreat', '최고 위협 단계', stats.peakThreat > 0 ? stats.peakThreat : null);
  addPlain('peakNearby', '한 번에 둘러싼 적', stats.peakNearby > 0 ? `${num(stats.peakNearby)}마리` : null);
  addPlain('variantsKilled', '변종 처치', stats.variantsKilled > 0 ? `${num(stats.variantsKilled)}마리` : null);
  addPlain('hitsTaken', '받은 공격', stats.hitsTaken > 0 ? `${num(stats.hitsTaken)}번` : null);

  // Phase 2 plain cards
  addPlain('burstDangerCount', '폭딜 위기 (3초 35%+)', stats.burstDangerCount > 0 ? `${num(stats.burstDangerCount)}회` : null, true);
  addPlain('stillRatio', stats.stillRatio >= 30 ? '말뚝 장인 (정지 비율)' : '제자리 전투 비율', stats.stillRatio >= 10 ? `${stats.stillRatio}%` : null);
  addPlain('topSynergies', '핵심 시너지', stats.topSynergies && stats.topSynergies.length ? stats.topSynergies.map(s => `${s.name} ${s.count}`).join(' · ') : null);
  addPlain('xpSplit', '경험치 출처', stats.xpSplit && stats.xpSplit.huntPct > 0 && stats.xpSplit.orbPct > 0 ? `사냥 ${stats.xpSplit.huntPct}% · 구슬 ${stats.xpSplit.orbPct}%` : null);
  addPlain('peakSpeed', '순간 최고 속도', stats.peakSpeed > 520 ? `${num(stats.peakSpeed)}px/s` : null);
  addPlain('slowedSec', '둔화 당한 시간', stats.slowedSec >= 3 ? clock(stats.slowedSec) : null);
  addPlain('sprintSec', '질주한 시간', stats.sprintSec >= 5 ? clock(stats.sprintSec) : null);
  addPlain('fastestLevelSec', '최속 레벨업', stats.fastestLevelSec > 0 ? `${stats.fastestLevelSec}초${stats.lv8Sec ? ` · Lv8 ${clock(stats.lv8Sec)}` : ''}` : null);
  addPlain('critStats', '치명타 기록', stats.critStats && stats.critStats.crits >= 5 ? `${num(stats.critStats.crits)}회 (${stats.critStats.rate}%)${stats.critStats.superCrits > 0 ? ` · 초 ${num(stats.critStats.superCrits)}` : ''}` : null);
  addPlain('dotShare', '화상·출혈 비중', dealtInfo.dotPct >= 5 && dealtInfo.dotDmg > 0 ? `${dealtInfo.dotPct}% (${num(dealtInfo.dotDmg)})` : null);
  addPlain('longestNoHitSec', '최장 무피격 생존', stats.longestNoHitSec >= 15 ? clock(stats.longestNoHitSec) : null);
  addPlain('shieldEfficiency', '보호막 활용 효율', shieldEff !== null && shieldEff > 0 ? `${shieldEff}%` : null);
  addPlain('atkGrowth', '기본 공격력 성장', stats.atkGrowth && stats.atkGrowth.end > stats.atkGrowth.start ? `${num(stats.atkGrowth.start)} → ${num(stats.atkGrowth.end)} (${stats.atkGrowth.ratio}배)` : null);
  addPlain('nearDeathKills', '빈사 상태 처치 (HP 10%↓)', stats.nearDeathKills >= 1 ? `${num(stats.nearDeathKills)}마리` : null);
  addPlain('peakThreatSec', '최고 위협 버틴 시간', stats.peakThreat >= 2 && stats.peakThreatSec >= 5 ? `위협 ${stats.peakThreat} · ${clock(stats.peakThreatSec)}` : null);
  addPlain('meleeVsRanged', '근접 vs 원거리·기타', dealtInfo.total > 0 && dealtInfo.meleePct > 0 && dealtInfo.meleePct < 100 ? `근접 ${dealtInfo.meleePct}% · 기타 ${100 - dealtInfo.meleePct}%` : null);
  addPlain('arenaPositioning', '전장 선호 위치', stats.arenaPositioning && stats.arenaPositioning.centerPct > 0 && stats.arenaPositioning.outerPct > 0 && (totalSec >= 30 || Math.abs(stats.arenaPositioning.centerPct - 50) >= 20) ? `중앙 ${stats.arenaPositioning.centerPct}% · 외곽 ${stats.arenaPositioning.outerPct}%` : null);
  addPlain('hottestThreat', '가장 뜨거웠던 위협', stats.hottestThreat && stats.hottestThreat.kills >= 5 ? `위협 ${stats.hottestThreat.threat} (${num(stats.hottestThreat.kills)}처치)` : null);
  addPlain('unusedSpells', '아껴둔 주문', totalSec >= 30 && stats.unusedSpells && stats.unusedSpells.length ? stats.unusedSpells.map(abilityName).join(', ') : null);
  addPlain('dpsInflation', '초반 vs 후반 DPS', stats.dpsInflation && stats.dpsInflation.endDps > 0 ? `${num(stats.dpsInflation.startDps)} → ${num(stats.dpsInflation.endDps)} (${stats.dpsInflation.ratio}배)` : null);
  addPlain('peakShotsNear', '최다 탄막 밀집', stats.peakShotsNear && stats.peakShotsNear.count >= 5 ? `${num(stats.peakShotsNear.count)}발 (${clock(stats.peakShotsNear.atSec)})` : null);
  const last10Parts = [];
  if (stats.lastTenSec) {
    if (stats.lastTenSec.kills > 0) last10Parts.push(`${num(stats.lastTenSec.kills)}처치`);
    if (stats.lastTenSec.damage > 0) last10Parts.push(`${num(stats.lastTenSec.damage)} 피해`);
  }
  addPlain('lastTenSec', '최후 10초 스퍼트', last10Parts.length ? last10Parts.join(' · ') : null);
  addPlain('oneTrickShare', oneTrickLabel || '딜 비중', oneTrickValue);
  addPlain('bossTimeShare', '보스전 소요 시간', bossTimeSec > 0 ? `${clock(bossTimeSec)}${bossTimePct > 0 ? ` (${bossTimePct}%)` : ''}` : null);
  addPlain('bossVsMobTaken', '보스 vs 일반 피격', bossTakenPct !== null && bossTakenPct > 0 && bossTakenPct < 100 ? `보스 ${bossTakenPct}% · 일반 ${100 - bossTakenPct}%` : null);

  if (!runTitle && !pool.length) {
    return <p className="run-results-empty">없음</p>;
  }

  const shuffled = deterministicShuffle(pool, seedKey);
  const totalPages = Math.max(1, Math.ceil(shuffled.length / FUN_PAGE_SIZE));
  const pageIdx = batch % totalPages;
  const visible = shuffled.slice(pageIdx * FUN_PAGE_SIZE, (pageIdx + 1) * FUN_PAGE_SIZE);

  return <div className="run-fun-grid">
    {runTitle && <section className="run-fun-title">
      <small>이번 판의 칭호</small>
      <h3>{runTitle.name}</h3>
      <p>{runTitle.description}</p>
      {playstyleTags.length > 0 && <div className="run-fun-tags" aria-label="전투 성향 태그">
        {playstyleTags.map(tag => <span key={tag} className="run-fun-tag">#{tag}</span>)}
      </div>}
    </section>}
    {visible.map(item => item.node)}
    {shuffled.length > FUN_PAGE_SIZE && <button
      type="button"
      className="run-fun-more"
      onClick={() => setBatch(b => (b + 1) % totalPages)}
    >다른 기록 보기 ({pageIdx + 1}/{totalPages})</button>}
  </div>;
}

function PixelArrow({left = false}) {
  const xs = [1, 2, 3, 4, 4, 3, 2, 1];
  return <svg width="18" height="20" viewBox="0 0 8 10" aria-hidden="true" shapeRendering="crispEdges">
    {xs.map((x, i) => <rect key={i} x={left ? 6 - x : x} y={i + 1} width="2" height="1" fill="currentColor"/>)}
  </svg>;
}

const SWIPE_PX = 50;

function ResultsWindow({run, emblemSword, onClose}) {
  const stats = run.stats || {};
  // 통계가 없는 판(이전 버전에서 끝난 판)은 비어 있는 쪽을 건너뛴다.
  const pages = run.stats ? PAGES : PAGES.filter(([id]) => id === 'summary' || id === 'taken');
  const [index, setIndex] = useState(0);
  const swipe = useRef(null);
  const dialogRef = useRef(null);
  const popup = useAnchoredPopup(300, 180, false);
  const {selectedId, setSelectedId} = popup;
  const at = Math.min(index, pages.length - 1);
  const page = pages[at][0];
  const go = step => {
    setSelectedId(null);
    setIndex(i => Math.max(0, Math.min(pages.length - 1, i + step)));
  };
  useEffect(() => {
    const onKey = event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedId(null);
        setIndex(i => Math.max(0, Math.min(pages.length - 1, i + (event.key === 'ArrowLeft' ? -1 : 1))));
        return;
      }
      if (event.key !== 'Escape' && event.code !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (selectedId) {
        dialogRef.current?.querySelector('.run-build-items button[aria-expanded="true"]')?.focus();
        setSelectedId(null);
      } else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, pages.length, selectedId, setSelectedId]);
  let body = <SummaryPage run={run} emblemSword={emblemSword} popup={popup} dialogRef={dialogRef}/>;
  if (page === 'dealt') body = <DealtPage stats={stats}/>;
  if (page === 'taken') body = <TakenPage run={run} stats={stats}/>;
  if (page === 'fun') body = <FunPage run={run} stats={stats}/>;
  const onPointerDown = event => { swipe.current = {x: event.clientX, y: event.clientY}; };
  const onPointerUp = event => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(event.clientY - start.y)) go(dx < 0 ? 1 : -1);
  };
  return createPortal(<div className="run-results-overlay" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialogRef} className="run-results" role="dialog" aria-modal="true" aria-label="판 결과" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
      <button type="button" className="meta-close-btn run-results-close" onClick={onClose} aria-label="닫기" title="닫기"><PixelCloseIcon/></button>
      <div key={page} className="run-results-page">
        {page !== 'summary' && <h2 className="run-results-title">{pages[at][1]}</h2>}
        {body}
      </div>
      <nav className="run-results-nav" aria-label="결과 쪽 넘기기">
        <button type="button" className="run-results-step" disabled={at === 0} onClick={() => go(-1)} aria-label="이전 쪽" title="이전"><PixelArrow left/></button>
        <span className="run-results-dots">
          <span className="run-results-dots-label">{pages[at][1]}</span>
          <span className="run-results-dots-row">{pages.map(([id, label], i) =>
            <button key={id} type="button" className={`run-results-dot${i === at ? ' is-active' : ''}`} aria-label={label} aria-current={i === at ? 'page' : undefined}
              onClick={() => { setSelectedId(null); setIndex(i); }}/>)}</span>
        </span>
        <button type="button" className="run-results-step" disabled={at === pages.length - 1} onClick={() => go(1)} aria-label="다음 쪽" title="다음"><PixelArrow/></button>
      </nav>
    </section>
  </div>, document.body);
}

export default function RunResults({run, emblemSword}) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="mode-switch-btn run-results-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>결과 보기</button>
    {open && <ResultsWindow run={run} emblemSword={emblemSword} onClose={() => setOpen(false)}/>}
  </>;
}
