import React from 'react';
import ICON_BADGES from './iconBadges.json';
const rules = require('./gameRules');

export { ICON_BADGES };

export const DESCRIPTION_ICONS = [
  { id: 'atk', token: '{atk=}', label: '공격력', sample: '{atk=150%}' },
  { id: 'sword', token: '{sword=}', label: '검 피해', sample: '{sword=+15%}' },
  { id: 'damage', token: '{damage=}', label: '피해', sample: '{damage=+10%}' },
  { id: 'damage_minus', token: '{damage_minus=}', label: '주는 피해 감소', sample: '{damage_minus=40%}' },
  { id: 'hp', token: '{hp=}', label: '체력', sample: '{hp=+15%}' },
  { id: 'shield', token: '{shield=}', label: '보호막', sample: '{shield=15%}' },
  { id: 'guard', token: '{guard=}', label: '받는 피해 감소', sample: '{guard=10%}' },
  { id: 'def', token: '{def=}', label: '받는 피해', sample: '{def=+15%}' },
  { id: 'cd', token: '{cd=}', label: '재사용 대기시간', sample: '{cd=-5%}' },
  { id: 'crit', token: '{crit=}', label: '모든 치명타 확률', sample: '{crit=+10%}' },
  { id: 'swordCrit', token: '{swordCrit=}', label: '검 치명타 확률', sample: '{swordCrit=+10%}' },
  { id: 'critDmg', token: '{critDmg=}', label: '치명타 피해', sample: '{critDmg=+25%}' },
  { id: 'speed', token: '{speed=}', label: '이동 속도', sample: '{speed=1.5배}' },
  { id: 'slow', token: '{slow=}', label: '둔화', sample: '{slow=40%}' },
  { id: 'spin', token: '{spin=}', label: '회전 속도', sample: '{spin=+20%}' },
  { id: 'len', token: '{len=}', label: '검 길이', sample: '{len=+15%}' },
  { id: 'range', token: '{range}', label: '범위', sample: '{range}' },
];

const ICON_BY_ID = Object.fromEntries(DESCRIPTION_ICONS.map(icon => [icon.id, icon]));
// A value-less icon stands for a word in the sentence ('{crit}가 적중하면' = 치명타), not the stat it raises.
const NOUN_LABEL = { crit: '치명타' };
const nounLabel = icon => NOUN_LABEL[icon.id] || icon.label;

const TOKEN_RE = /(\{detail=(?:[^{}]|\{[a-zA-Z0-9_]+(?:=[^{}]*)?\})+\}|\(\{[a-zA-Z0-9_]+(?:=[^}]*)?\}\)|\{\([a-zA-Z0-9_]+(?:=[^)]*)?\)\}|\{[a-zA-Z0-9_]+(?:=[^}]*)?\})/g;

export const ICON_PATHS = {
  atk: { vb: '3 0 10 16', w: 10, h: 16, d: 'M7 1h2v1H7zM6 2h4v8H6zM3 10h10v2H3zM7 12h2v2H7zM6 14h4v1H6z' },
  sword: { vb: '1 0 14 16', w: 14, h: 16, d: 'M12 1h2v3h-2zM10 4h2v2h-2zM8 6h2v2H8zM6 8h2v2H6zM4 10h2v2H4zM2 12h2v2H2z' },
  damage: { vb: '1 0 14 16', w: 14, h: 16, d: 'M7 1h2v2H7zM2 2h1v1H2zM13 2h1v1H13zM3 3h1v1H3zM6 3h4v1H6zM12 3h1v1H12zM3 4h10v1H3zM4 5h8v1H4zM2 6h12v1H2zM1 7h14v2H1zM2 9h12v1H2zM4 10h8v1H4zM3 11h10v1H3zM3 12h1v1H3zM6 12h4v1H6zM12 12h1v1H12zM2 13h1v1H2zM7 13h2v2H7zM13 13h1v1H13z' },
  hp: { vb: '1 0 14 16', w: 14, h: 16, d: 'M3 2h3v1H3zM10 2h3v1h-3zM2 3h5v1H2zM9 3h5v1H9zM1 4h14v3H1zM2 7h12v2H2zM3 9h10v1H3zM4 10h8v1H4zM5 11h6v1H5zM6 12h4v1H6zM7 13h2v1H7z' },
  shield: { vb: '2 0 12 16', w: 12, h: 16, d: 'M2 1h12v7H2zM3 8h10v2H3zM4 10h8v2H4zM5 12h6v1H5zM6 13h4v1H6zM7 14h2v1H7z' },
  guard: { vb: '1 0 14 16', w: 14, h: 16, d: 'M3 2h3v2H3zM10 2h3v2h-3zM1 4h5v4H1zM10 4h5v4h-5zM5 5h6v3H5zM4 8h8v5H4zM3 13h10v2H3z' },
  def: { vb: '1 0 14 16', w: 14, h: 16, d: 'M7 1h2v1H7zM5 2h6v1H5zM4 3h2v1H4zM7 3h2v1H7zM10 3h2v1H10zM3 4h1v1H3zM7 4h2v1H7zM12 4h1v1H12zM2 5h2v1H2zM12 5h2v1H12zM2 6h1v1H2zM13 6h1v1H13zM1 7h4v1H1zM11 7h4v1H11zM1 8h4v1H1zM11 8h4v1H11zM2 9h1v1H2zM13 9h1v1H13zM2 10h2v1H2zM12 10h2v1H12zM3 11h1v1H3zM7 11h2v1H7zM12 11h1v1H12zM4 12h2v1H4zM7 12h2v1H7zM10 12h2v1H10zM5 13h6v1H5zM7 14h2v1H7z' },
  cd: { vb: '1 0 14 16', w: 14, h: 16, d: 'M5 1h6v2H5zM3 2h2v2H3zM11 2h2v2h-2zM2 3h2v2H2zM12 3h2v2h-2zM1 5h2v6H1zM13 5h2v6h-2zM2 11h2v2H2zM12 11h2v2h-2zM3 12h2v2H3zM11 12h2v2h-2zM5 13h6v2H5zM7 4h2v5H7zM9 7h3v2H9z' },
  crit: { vb: '1 0 14 16', w: 14, h: 16, d: 'M7 1h2v2H7zM6 3h4v2H6zM5 5h6v1H5zM3 6h10v1H3zM1 7h14v2H1zM3 9h10v1H3zM5 10h6v1H5zM6 11h4v2H6zM7 13h2v2H7z' },
  critDmg: { vb: '1 0 14 16', w: 14, h: 16, d: 'M7 1h2v3H7zM2 2h2v2H2zM12 2h2v2h-2zM4 4h2v2H4zM10 4h2v2h-2zM6 5h4v6H6zM1 7h5v2H1zM10 7h5v2h-5zM4 10h2v2H4zM10 10h2v2h-2zM2 12h2v2H2zM12 12h2v2h-2zM7 12h2v3H7z' },
  speed: { vb: '3 0 10 16', w: 10, h: 16, d: 'M8 1h4v2H8zM7 3h4v2H7zM5 5h5v2H5zM3 7h10v2H3zM6 9h5v2H6zM5 11h4v2H5zM4 13h4v2H4z' },
  slow: { vb: '1 0 14 16', w: 14, h: 16, d: 'M7 1h2v14H7zM1 7h14v2H1zM5 2h6v1H5zM5 13h6v1H5zM2 5h1v6H2zM13 5h1v6h-1zM4 4h2v2H4zM10 4h2v2h-2zM4 10h2v2H4zM10 10h2v2h-2z' },
  spin: { vb: '1 0 14 16', w: 14, h: 16, d: 'M5 1h6v2H5zM3 2h2v2H3zM11 2h2v1h-2zM9 3h5v2H9zM2 4h2v1H2zM1 5h2v6H1zM2 11h2v2H2zM3 12h2v2H3zM5 13h6v2H5zM11 12h2v2h-2zM12 10h2v2h-2z' },
  range: { vb: '2 0 12 16', w: 12, h: 16, d: 'M5 2h6v1H5zM3 3h2v1H3zM11 3h2v1h-2zM2 4h1v8H2zM13 4h1v8h-1zM3 12h2v1H3zM11 12h2v1h-2zM5 13h6v1H5zM7 7h2v2H7z' },
  len: { vb: '1 0 14 16', w: 14, h: 16, d: 'M1 4h2v8H1zM13 4h2v8h-2zM5 5h2v2H5zM9 5h2v2H9zM3 7h10v2H3zM5 9h2v2H5zM9 9h2v2H9z' },
};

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

// iconBadges.json (drawn in the Lab 아이콘 tab): `cut` removes base pixels for this icon only, `layers` are painted on top.
export function badgedShape(id, badge = ICON_BADGES[id]) {
  const base = ICON_PATHS[(badge && badge.base) || id];
  if (!base) return null;
  const layers = (badge && badge.layers) || [];
  const cut = badge && badge.cut;
  if (!layers.length && !cut) return base;
  let d = base.d;
  if (cut) {
    const gone = new Set(pathCells(cut).map(([x, y]) => `${x},${y}`));
    d = cellsPath(pathCells(base.d).filter(([x, y]) => !gone.has(`${x},${y}`)));
  }
  let x0 = Number(base.vb.split(' ')[0]);
  let x1 = x0 + base.w;
  for (const layer of layers) for (const [x] of pathCells(layer.d)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); }
  return { ...base, d, vb: `${x0} 0 ${x1 - x0} 16`, w: x1 - x0, layers };
}

export const statColorStyle = id => (ICON_BADGES[id] && ICON_BADGES[id].color ? { color: ICON_BADGES[id].color } : undefined);

export function IconSvg({ shape }) {
  if (!shape) return null;
  return (
    <svg viewBox={shape.vb} width={shape.w} height={shape.h} shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <path fill="currentColor" d={shape.d} />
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
      return <span key={idx} className="desc-effect" data-tip={parsed.detail} data-tip-desc={parsed.val}
        data-effect-detail={interactiveDetails ? '' : undefined}
        role={interactiveDetails ? 'button' : undefined} tabIndex={interactiveDetails ? 0 : undefined}
        aria-label={interactiveDetails ? `${parsed.detail}. ${plainDescription(parsed.val)}` : undefined}
        onClick={interactiveDetails ? e => e.stopPropagation() : undefined}
        onKeyDown={interactiveDetails ? e => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.click();
        } : undefined}>{parsed.detail}</span>;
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
