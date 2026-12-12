import React, {useEffect, useRef, useState} from 'react';
import {OwnedAugments, descriptionWithCurrent, DURATION_ICON} from './AugmentPicker';
import {buffById} from './augmentProgress';
import {AugmentIcon} from './augmentIcon';
import SkillIcon from './SkillIcon';
import SkillStars from './SkillStars';
import DescriptionText, {DescIcon, IconSvg, statColorStyle} from './DescriptionText';
import {LowSpecToggle, SpellAutoToggle, TouchMoveSelector} from './SettingsMenu';
import {isMemoShortcut} from './PauseMemo';
const rules = require('./gameRules');

function QuitControl({onQuit}) {
  const [confirm, setConfirm] = useState(false);
  if (!onQuit) return null;
  if (!confirm) return <button type="button" className="mode-switch-btn pause-quit" onClick={() => setConfirm(true)}>게임 종료</button>;
  return <span className="pause-quit-confirm" role="group" aria-label="게임 종료 확인">
    <span>이번 판을 끝낼까요?</span>
    <button type="button" className="mode-switch-btn pause-quit pause-quit-yes" autoFocus onClick={onQuit}>종료</button>
    <button type="button" className="mode-switch-btn" onClick={() => setConfirm(false)}>취소</button>
  </span>;
}

const PAUSE_TABS = [['skills', '스킬/주문'], ['augments', '증강'], ['stats', '능력치'], ['settings', '설정']];
const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
const roundStat = value => Math.round(value * 100) / 100;

export function pauseStatLines(owned, level, difficulty) {
  const mod = rules.modifiers(owned);
  const now = rules.stats(level, owned, difficulty, false, undefined, true);
  const unmodified = rules.stats(level, [], difficulty);
  const scaled = (icon, label, value, beforeMultiplier = 1, lowerBetter = false) => ({
    icon, label, base: 100, add: (beforeMultiplier - 1) * 100,
    multiplier: finite(value / beforeMultiplier, 1),
    unit: '%', addUnit: '%p', change: value - 1, lowerBetter,
  });
  const crit = finite(mod.critChance, 0) + finite(mod.allCritChance, 0);
  const critDamage = finite(mod.critDamage, 2);
  const extraBlades = mod.extraBlades || 0;
  return [
    {icon: 'atk', label: '공격력', ...now.damageParts, change: now.damage / unmodified.damage - 1},
    {icon: 'hp', label: '최대 체력', ...now.hpParts, change: now.hpmax / unmodified.hpmax - 1},
    scaled('sword', '검 피해', mod.damageScale, mod.swordDamageBase),
    scaled('spin', '회전 속도', mod.spin, mod.spinBase),
    scaled('len', '검 길이', mod.length, 1 + mod.lengthFlat),
    scaled('sword', '검 굵기', mod.width),
    {icon: 'sword', label: '추가 검', base: 0, add: extraBlades, multiplier: 1, change: extraBlades},
    {icon: 'swordCrit', label: '검 치명타 확률', base: 0, add: crit * 100 / mod.critChanceScale,
      multiplier: mod.critChanceScale, unit: '%', addUnit: '%p', change: Math.min(1, crit)},
    {icon: 'critDmg', label: '치명타 피해', base: 200, add: (critDamage / mod.critDamageScale - 2) * 100,
      multiplier: mod.critDamageScale, unit: '%', addUnit: '%p', change: critDamage / 2 - 1},
    scaled('cd', '스킬 재사용 대기시간', mod.hasteCooldown, 1, true),
    scaled('cd', '주문 재사용 대기시간', mod.spellCooldown, 1, true),
    scaled('speed', '이동 속도', mod.movement, mod.movementBase),
    scaled('def', '받는 피해', mod.damageTaken, 1, true),
    scaled('hp', '회복량', mod.healScale),
    scaled('range', '경험치 획득', mod.xpScale),
  ];
}

function StatsTab({augments, level, difficulty}) {
  const lines = pauseStatLines(augments, level, difficulty);
  return <div className="pause-tab-body">
    <p className="pause-stat-level">Lv. {level}</p>
    <ul className="pause-stat-list">{lines.map(line => {
      const changed = Math.abs(line.change) > 0.0005;
      const good = line.lowerBetter ? line.change < 0 : line.change > 0;
      const add = roundStat(line.add);
      return <li key={line.label} className={changed ? (good ? 'pause-stat-up' : 'pause-stat-down') : 'pause-stat-same'}>
        <span className="pause-stat-label"><DescIcon id={line.icon}/>{line.label}</span>
        <span className="pause-stat-value">
          ({roundStat(line.base)}{line.unit}({add < 0 ? '' : '+'}{add}{line.addUnit}))(x{roundStat(line.multiplier)})
        </span>
      </li>;
    })}</ul>
  </div>;
}

function SkillsTab({skills, augments, augmentProgress, buffBar, skillUpgradeMax}) {
  if (!skills.length) return <div className="pause-tab-body"><p className="pause-empty">없음</p></div>;
  const buffMap = buffById(buffBar);
  return <div className="pause-tab-body"><ul className="pause-skill-list">{skills.map(spec => {
    const used = rules.skillUpgrades(augments, spec.id);
    const upgrades = augments.filter((id, i) => augments.indexOf(id) === i)
      .map(id => rules.AUGMENTS.find(a => a.id === id))
      .filter(a => a && rules.upgradeTargets(a).includes(spec.id));
    const book = [...rules.SKILLS, ...rules.SPELLS].find(s => s.id === spec.id);
    const description = spec.description || (book && book.description) || '';
    const duration = spec.duration > 0 ? spec.duration : (book && book.duration) || 0;
    return <li key={spec.code || spec.id} className="pause-skill">
      <div className="pause-skill-head">
        <span className="pause-skill-icon-col">
          <span className="pause-skill-icon" aria-hidden="true"><SkillIcon id={spec.icon || spec.id} code={spec.code}/></span>
          <SkillStars used={used} max={skillUpgradeMax}/>
        </span>
        <strong>{spec.name}</strong>
        {(duration > 0 || spec.cooldown > 0) && <span className="pause-skill-timing">
          {duration > 0 && <span className="desc-stat desc-stat-duration" title="지속시간"><span className="desc-icon" aria-hidden="true"><IconSvg shape={DURATION_ICON}/></span>{Math.round(duration / 100) / 10}초</span>}
          {spec.cooldown > 0 && <span className="desc-stat desc-stat-cd" style={statColorStyle('cd')} title="재사용 대기시간"><span className="desc-icon" aria-hidden="true"><DescIcon id="cd"/></span>{Math.round(spec.cooldown / 100) / 10}초</span>}
        </span>}
        {spec.maxCharges > 1 && <span className="pause-skill-num">충전 {spec.maxCharges}회</span>}
      </div>
      {description && <p className="pause-skill-desc"><DescriptionText text={description}/></p>}
      {upgrades.length > 0 && <details className="pause-disclosure"><summary>적용 증강 · {upgrades.length}종</summary><ul className="pause-skill-augments">{upgrades.map(a =>
        <li key={a.id}>
          <div className="pause-skill-augment-title"><AugmentIcon id={a.id} name={a.name} tier={a.tier}/><strong>{a.name}</strong></div>
          <div><DescriptionText text={descriptionWithCurrent(a, rules.rank(augments, a.id), augmentProgress, buffMap)}/></div>
        </li>)}</ul></details>}
    </li>;
  })}</ul></div>;
}

export default function PauseMenu({onResume, onQuit, onOpenMemo, memoOpen, modeBadge, augments = [], originBlessings = [], augmentProgress, buffBar, lostAugments, pendingAugments, onChooseAugment, skills = [], level = 1, difficulty, skillUpgradeMax = rules.SKILL_UPGRADE_MAX, lowSpec, onLowSpecChange, lowSpecRecommended, onDismissLowSpecRecommendation, spellAuto, onSpellAutoChange, touchMode, touchMoveMode, onTouchMoveModeChange, children}) {
  const resumeRef = useRef(null);
  const openMemoRef = useRef(onOpenMemo);
  openMemoRef.current = onOpenMemo;
  useEffect(() => {
    const onKey = e => {
      if (!memoOpen && !e.repeat && openMemoRef.current && isMemoShortcut(e)) {
        e.preventDefault();
        openMemoRef.current();
        return;
      }
      if (memoOpen) return;
      if (e.key !== 'Escape' && e.code !== 'Escape') return;
      e.preventDefault();
      if (!e.repeat) onResume();
    };
    window.addEventListener('keydown', onKey, true);
    if (!memoOpen) resumeRef.current.focus({preventScroll: touchMode});
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onResume, memoOpen, touchMode]);

  const [tab, setTab] = useState('skills');
  const ownedCount = augments.filter(id => !String(id).startsWith(rules.LEARN_PREFIX)).length;
  const canChoose = pendingAugments > 0 && onChooseAugment;
  return <div className="augment-overlay pause-memo-overlay pause-menu-overlay" role="dialog" aria-modal="true" aria-label="일시정지">
    <div className="augment-panel pause-memo pause-menu">
      <div className="augment-header">
        <h2>일시정지</h2>
        {modeBadge}
      </div>
      <div className="pause-tabs" role="tablist" aria-label="일시정지 보기">
        {PAUSE_TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`pause-tab-${id}`} aria-selected={tab === id} aria-controls="pause-tab-panel"
          className={`pause-tab${tab === id ? ' pause-tab-active' : ''}`} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {canChoose && <button type="button" className="mode-switch-btn pause-pick" onClick={onChooseAugment}>증강 선택 ({pendingAugments}회)</button>}
      <div key={tab} id="pause-tab-panel" className="pause-tab-panel" role="tabpanel" aria-labelledby={`pause-tab-${tab}`}>
        {tab === 'augments' && <div className="pause-tab-body">
          {originBlessings.length > 0 && <div className="pause-memo-augments pause-origin-blessings">
            <h3>기원의 별</h3>
            <ul>{originBlessings.map(id => {
              const b = rules.ORIGIN_BLESSINGS[id];
              return b && <li key={id}><AugmentIcon id={id} name={b.name} tier={b.tier}/><strong>{b.name}</strong> {b.description}</li>;
            })}</ul>
          </div>}
          <div className="pause-memo-augments">
            {ownedCount > 0 ? <>
              <h3>보유 증강 · {ownedCount}개</h3>
              <OwnedAugments owned={augments} augmentProgress={augmentProgress} buffBar={buffBar} lostAugments={lostAugments}/>
            </> : <p className="pause-empty">보유 증강 없음</p>}
          </div>
        </div>}
        {tab === 'stats' && <StatsTab augments={augments} level={level} difficulty={difficulty}/>}
        {tab === 'skills' && <SkillsTab skills={skills} augments={augments} augmentProgress={augmentProgress} buffBar={buffBar} skillUpgradeMax={skillUpgradeMax}/>}
        {tab === 'settings' && <div className="pause-tab-body pause-settings">
          {children}
          <LowSpecToggle enabled={lowSpec} onChange={onLowSpecChange} recommended={lowSpecRecommended} onDismissRecommendation={onDismissLowSpecRecommendation}/>
          <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
          {touchMode && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
        </div>}
      </div>
      <div className="pause-memo-actions">
        <QuitControl onQuit={onQuit}/>
        <button ref={resumeRef} type="button" className="mode-switch-btn pause-memo-resume" onClick={onResume}>계속하기<span className="pause-key-hint"> (Esc)</span></button>
      </div>
    </div>
  </div>;
}
