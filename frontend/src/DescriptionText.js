import React from 'react';
import ICON_BADGES from './iconBadges.json';
import casinoRuleSprite from './assets/pixel/effects/1240-casino-slot-symbols.png';
const rules = require('./gameRules');

const DETAIL_ICON_FRAMES = {
  '황금 타임': 0,
  '올인 광풍': 1,
  '블랙잭 처형': 2,
  '파산 위기': 3,
  '럭키 777 (7%)': 4,
};

export { ICON_BADGES };

export const DESCRIPTION_ICONS = [
  { id: 'atk', token: '{atk=}', label: '공격력', sample: '{atk=150%}' },
  { id: 'sword', token: '{sword=}', label: '검 피해', sample: '{sword=15%}' },
  { id: 'damage', token: '{damage=}', label: '피해', sample: '{damage=10%}' },
  { id: 'damage_minus', token: '{damage_minus=}', label: '주는 피해 감소', sample: '{damage_minus=40%}' },
  { id: 'hp', token: '{hp=}', label: '체력', sample: '{hp=15%}' },
  { id: 'shield', token: '{shield=}', label: '보호막', sample: '{shield=15%}' },
  { id: 'guard', token: '{guard=}', label: '받는 피해 감소', sample: '{guard=10%}' },
  { id: 'def', token: '{def=}', label: '받는 피해', sample: '{def=15%}' },
  { id: 'cd', token: '{cd=}', label: '재사용 대기시간', sample: '{cd=-5%}' },
  { id: 'crit', token: '{crit=}', label: '모든 치명타 확률', sample: '{crit=10%}' },
  { id: 'swordCrit', token: '{swordCrit=}', label: '검 치명타 확률', sample: '{swordCrit=10%}' },
  { id: 'critDmg', token: '{critDmg=}', label: '치명타 피해', sample: '{critDmg=25%}' },
  { id: 'speed', token: '{speed=}', label: '이동 속도', sample: '{speed=1.5배}' },
  { id: 'slow', token: '{slow=}', label: '둔화', sample: '{slow=40%}' },
  { id: 'spin', token: '{spin=}', label: '회전 속도', sample: '{spin=20%}' },
  { id: 'len', token: '{len=}', label: '검 길이', sample: '{len=15%}' },
  { id: 'range', token: '{range}', label: '범위', sample: '{range}' },
];

const ICON_BY_ID = Object.fromEntries(DESCRIPTION_ICONS.map(icon => [icon.id, icon]));
// A value-less icon stands for a word in the sentence ('{crit}가 적중하면' = 치명타), not the stat it raises.
const NOUN_LABEL = { crit: '치명타' };
const nounLabel = icon => NOUN_LABEL[icon.id] || icon.label;

const TOKEN_RE = /(\{detail=(?:[^{}]|\{[a-zA-Z0-9_]+(?:=[^{}]*)?\})+\}|\(\{[a-zA-Z0-9_]+(?:=[^}]*)?\}\)|\{\([a-zA-Z0-9_]+(?:=[^)]*)?\)\}|\{[a-zA-Z0-9_]+(?:=[^}]*)?\})/g;

const RECT_RE = /M(-?\d+) (-?\d+)h(\d+)v(\d+)(?:H-?\d+|h-?\d+)z/g;

export function pathCells(d) {
  const cells = [];
  for (const m of String(d || '').matchAll(RECT_RE)) {
    const [x, y, w, h] = m.slice(1).map(Number);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells.push([i, j]);
  }
  return cells;
}

export function cellsPath(cells) {
  const runs = [];
  const rows = new Map();
  for (const [x, y] of cells) rows.set(y, [...(rows.get(y) || []), x]);
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    const xs = [...new Set(rows.get(y))].sort((a, b) => a - b);
    for (let i = 0; i < xs.length;) {
      let j = i;
      while (j + 1 < xs.length && xs[j + 1] === xs[j] + 1) j++;
      const run = runs.find(r => r.x === xs[i] && r.w === xs[j] - xs[i] + 1 && r.y + r.h === y);
      if (run) run.h++;
      else runs.push({ x: xs[i], y, w: xs[j] - xs[i] + 1, h: 1 });
      i = j + 1;
    }
  }
  return runs.map(r => `M${r.x} ${r.y}h${r.w}v${r.h}H${r.x}z`).join('');
}

// iconBadges.json (drawn in the Lab 아이콘 tab): all icon pixels are stored as colored layers.
export function badgedShape(id, badge = ICON_BADGES[id]) {
  const layers = (badge && badge.layers) || [];
  if (!layers.length) return { vb: '1 0 14 16', w: 14, h: 16, layers: [] };
  let x0 = Infinity;
  let x1 = -Infinity;
  for (const layer of layers) for (const [x] of pathCells(layer.d)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); }
  if (!Number.isFinite(x0)) return { vb: '1 0 14 16', w: 14, h: 16, layers: [] };
  return { vb: `${x0} 0 ${x1 - x0} 16`, w: x1 - x0, h: 16, layers };
}

export const statColorStyle = id => (ICON_BADGES[id] && ICON_BADGES[id].color ? { color: ICON_BADGES[id].color } : undefined);

export function IconSvg({ shape }) {
  if (!shape) return null;
  return (
    <svg viewBox={shape.vb} width={shape.w} height={shape.h} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {shape.d && <path fill="currentColor" d={shape.d} />}
      {shape.layers?.map((layer, i) => <path key={i} fill={layer.fill} d={layer.d} />)}
    </svg>
  );
}

function parseToken(part) {
  let parens = false;
  let inner = part;
  if (inner.startsWith('({') && inner.endsWith('})')) {
    parens = true;
    inner = inner.slice(2, -2);
  } else if (inner.startsWith('{(') && inner.endsWith(')}')) {
    parens = true;
    inner = inner.slice(2, -2);
  } else if (inner.startsWith('{') && inner.endsWith('}')) {
    inner = inner.slice(1, -1);
  } else {
    return null;
  }
  const eq = inner.indexOf('=');
  const rawId = eq >= 0 ? inner.slice(0, eq) : inner;
  let val = eq >= 0 ? inner.slice(eq + 1).trim() : '';
  if (!parens && val.startsWith('(') && val.endsWith(')')) {
    parens = true;
    val = val.slice(1, -1).trim();
  }
  if (rawId === 'text') {
    return { textOnly: true, val, parens };
  }
  if (rawId === 'detail') {
    const separator = val.indexOf('|');
    if (separator < 1 || separator === val.length - 1) return null;
    return { detail: val.slice(0, separator).trim(), val: val.slice(separator + 1).trim() };
  }
  const icon = ICON_BY_ID[rawId];
  if (!icon) return null;
  return { icon, val, parens };
}

export function DescIcon({ id }) {
  const icon = ICON_BY_ID[id];
  return icon ? <IconSvg shape={badgedShape(icon.id)} /> : null;
}

export function plainDescription(text) {
  if (!text) return '';
  return String(text).replace(TOKEN_RE, (full, _token, offset, source) => {
    const parsed = parseToken(full);
    if (!parsed) return full;
    if (parsed.detail) return parsed.detail;
    if (parsed.textOnly) return parsed.parens ? `(${parsed.val})` : parsed.val;
    // '검 피해가 {sword=+15%}', '{sword=2배} 피해' already name the stat, so the plain text keeps only the value.
    const word = parsed.icon.label.split(' ').pop();
    const named = new RegExp(`${word}[이가] $`).test(source.slice(0, offset)) ||
      source.slice(offset + full.length).startsWith(` ${word}`);
    let core = parsed.val ? parsed.icon.label : nounLabel(parsed.icon);
    if (parsed.val) core = named ? parsed.val : `${core} ${parsed.val}`;
    return parsed.parens ? `(${core})` : core;
  });
}

export const hasDescriptionDetails = text => String(text || '').includes('{detail=');

export function extractDescriptionIcons(texts) {
  const seen = new Set();
  for (const text of texts || []) {
    if (!text) continue;
    const parts = String(text).split(TOKEN_RE);
    for (const part of parts) {
      const parsed = parseToken(part);
      if (parsed && parsed.icon) seen.add(parsed.icon.id);
    }
  }
  return DESCRIPTION_ICONS.filter(icon => seen.has(icon.id));
}

// Native title tooltips appear after a delay in the system font, so one shared element follows hovered [data-tip] tokens instead.
export function installDescTip() {
  if (typeof document === 'undefined' || document.__descTipInstalled) return;
  document.__descTipInstalled = true;
  let tip = null;
  let target = null;
  let pinned = false;
  const hide = () => {
    target = null;
    pinned = false;
    if (tip) tip.style.display = 'none';
  };
  const trigger = (node, selector) => node instanceof Element ? node.closest(selector) : null;
  const show = (el) => {
    if (el === target) return;
    target = el;
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'desc-tip';
      tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
    }
    const sub = el.getAttribute('data-tip-sub');
    const desc = el.getAttribute('data-tip-desc');
    tip.textContent = '';
    if (sub) {
      const title = document.createElement('div');
      title.className = 'desc-tip-title';
      title.textContent = el.getAttribute('data-tip');
      const body = document.createElement('div');
      body.className = 'desc-tip-sub';
      body.textContent = sub;
      tip.append(title, body);
      tip.style.whiteSpace = 'normal';
      tip.style.maxWidth = `${Math.min(230, window.innerWidth - 16)}px`;
    } else if (desc) {
      // Referenced item: bold name over its plain-text description, wrapped.
      const title = document.createElement('div');
      title.className = 'desc-tip-title';
      title.textContent = el.getAttribute('data-tip');
      const body = document.createElement('div');
      for (const part of desc.split(TOKEN_RE)) {
        const parsed = parseToken(part);
        if (parsed?.textOnly) {
          const strong = document.createElement('strong');
          strong.className = 'desc-text-bold';
          strong.textContent = stripQuotes(parsed.val);
          body.appendChild(strong);
        } else if (parsed) {
          body.append(stripQuotes(plainDescription(part)));
        } else {
          body.append(stripQuotes(part));
        }
      }
      tip.append(title, body);
      tip.style.whiteSpace = 'pre-line';
      tip.style.maxWidth = `${Math.min(280, window.innerWidth - 16)}px`;
    } else {
      tip.textContent = el.getAttribute('data-tip');
      tip.style.whiteSpace = '';
      tip.style.maxWidth = '';
    }
    tip.style.left = '0px';
    tip.style.top = '0px';
    tip.style.display = 'block';
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const pad = 8;
    const left = Math.max(pad, Math.min(window.innerWidth - w - pad, r.left + r.width / 2 - w / 2));
    const top = Math.max(pad, Math.min(window.innerHeight - h - pad, r.top - h - 6 >= pad ? r.top - h - 6 : r.bottom + 6));
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };
  const effectSelector = '[data-effect-detail]';
  const observer = new MutationObserver(() => {
    if (target && !target.isConnected) hide();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('mouseover', (e) => {
    if (pinned) return;
    const el = trigger(e.target, '[data-tip]');
    if (el) show(el);
    else if (target !== document.activeElement) hide();
  });
  document.addEventListener('mouseout', (e) => {
    if (pinned || !target?.matches(effectSelector) || target === document.activeElement) return;
    if (target.contains(e.target) && trigger(e.relatedTarget, effectSelector) !== target) hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = trigger(e.target, effectSelector);
    if (el) { pinned = false; show(el); }
    else if (pinned) hide();
  });
  document.addEventListener('focusout', (e) => {
    if (target === e.target && target?.matches(effectSelector)) hide();
  });
  document.addEventListener('click', (e) => {
    const el = trigger(e.target, effectSelector);
    if (!el || (pinned && el === target)) { if (pinned) hide(); return; }
    show(el);
    pinned = true;
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && target?.matches(effectSelector)) {
      hide();
      e.stopPropagation();
    }
  }, true);
  document.addEventListener('pointerdown', (e) => {
    if (target?.matches(effectSelector) && !target.contains(e.target)) hide();
  });
  document.addEventListener('touchstart', (e) => {
    if (target?.matches(effectSelector) && !target.contains(e.target)) hide();
  }, { passive: true });
  document.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  window.addEventListener('blur', hide);
}

// Names quoted in a description ('회오리 베기') resolve to a skill/spell first, then a normal augment (learn cards share the skill's name).
let refIndex = null;
function referenceFor(name) {
  if (!refIndex) {
    refIndex = new Map();
    const lists = [rules.SKILLS, rules.SPELLS, (rules.AUGMENTS || []).filter(a => !a.learn)];
    for (const list of lists) for (const def of list || []) if (def && def.name && !refIndex.has(def.name)) refIndex.set(def.name, def);
  }
  return refIndex.get(name) || null;
}

const REF_RE = /(['\u2018][^'\u2018\u2019\n]+['\u2019])/;
const REF_RE_G = new RegExp(REF_RE.source, 'g');
function stripQuotes(text) {
  return String(text).replace(REF_RE_G, m => m.length > 2 ? m.slice(1, -1) : m);
}

function renderQuoted(part, idx) {
  if (!REF_RE.test(part)) return part;
  return part.split(REF_RE).map((seg, i) => {
    const name = seg.length > 2 && REF_RE.test(seg) ? seg.slice(1, -1) : null;
    const def = name && referenceFor(name);
    if (!def) return name || seg;
    return (
      <strong key={`${idx}-${i}`} className="desc-ref" data-tip={name} data-tip-desc={plainDescription(def.description)} style={{ fontWeight: 700, color: '#f1f4dd', borderBottom: '1px dotted #9fb8ac', cursor: 'help' }}>{name}</strong>
    );
  });
}

function renderDescriptionLine(text, interactiveDetails) {
  const parts = String(text).split(TOKEN_RE);
  return parts.map((part, idx) => {
    const parsed = parseToken(part);
    if (!parsed) return renderQuoted(part, idx);
    if (parsed.detail) {
      const iconFrame = DETAIL_ICON_FRAMES[parsed.detail];
      const hasIcon = iconFrame != null;
      return <span key={idx} className={hasIcon ? 'desc-effect-icon-btn' : 'desc-effect'} data-tip={parsed.detail} data-tip-desc={parsed.val}
        data-effect-detail={interactiveDetails ? '' : undefined}
        role={interactiveDetails ? 'button' : undefined} tabIndex={interactiveDetails ? 0 : undefined}
        aria-label={interactiveDetails ? `${parsed.detail}. ${plainDescription(parsed.val)}` : parsed.detail}
        onClick={interactiveDetails ? e => e.stopPropagation() : undefined}
        onKeyDown={interactiveDetails ? e => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.click();
        } : undefined}>
        {hasIcon
          ? <span className="desc-effect-sprite" aria-hidden="true" style={{ backgroundImage: `url(${casinoRuleSprite})`, backgroundSize: '500% 100%', backgroundPosition: `${(iconFrame / 4) * 100}% 0` }} />
          : parsed.detail}
      </span>;
    }
    if (parsed.textOnly) {
      return (
        <span key={idx} className="desc-text-bold">
          {renderQuoted(parsed.parens ? `(${parsed.val})` : parsed.val, idx)}
        </span>
      );
    }
    const { icon, val, parens } = parsed;
    if (parens) {
      return (
        <span
          key={idx}
          className={`desc-stat desc-stat-${icon.id}`}
          style={statColorStyle(icon.id)}
          data-tip={val ? `${icon.label} ${val}` : icon.label}
        >
          <span className="desc-stat-val">(</span>
          <span className="desc-icon" aria-hidden="true">
            <DescIcon id={icon.id} />
          </span>
          <span className="desc-stat-val">{val ? `${val})` : ')'}</span>
        </span>
      );
    }
    if (val) {
      return (
        <span
          key={idx}
          className={`desc-stat desc-stat-${icon.id}`}
          style={statColorStyle(icon.id)}
          data-tip={`${icon.label} ${val}`}
        >
          <span className="desc-icon" aria-hidden="true">
            <DescIcon id={icon.id} />
          </span>
          <span className="desc-stat-val">{val}</span>
        </span>
      );
    }
    return (
      <span
        key={idx}
        className={`desc-icon desc-stat-${icon.id}`}
        style={statColorStyle(icon.id)}
        role="img"
        aria-label={nounLabel(icon)}
        data-tip={nounLabel(icon)}
      >
        <DescIcon id={icon.id} />
      </span>
    );
  });
}

export default function DescriptionText({ text, interactiveDetails = true }) {
  installDescTip();
  if (!text) return null;
  const lines = String(text).split('\n');
  if (lines.length === 1) return <>{renderDescriptionLine(lines[0], interactiveDetails)}</>;
  return (
    <>
      {lines.map((line, lineIdx) => (
        <React.Fragment key={lineIdx}>
          {lineIdx > 0 && <br />}
          {renderDescriptionLine(line, interactiveDetails)}
        </React.Fragment>
      ))}
    </>
  );
}
