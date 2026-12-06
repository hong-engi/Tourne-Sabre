import React, {useState} from 'react';
import {GAME_VERSION} from './version';
const {AUGMENTS} = require('./gameRules');

const LOG_KEY = 'tourne-sabre-dps-practice-logs';
const FIELDS = [
  {id: 'picks', label: '증강 선택 횟수', initial: 30, min: 0, max: 999},
  {id: 'threat', label: '시작 위협도', initial: 15, min: 1, max: 1000},
  {id: 'seconds', label: '측정 시간 (초)', initial: 20, min: 10, max: 30},
  {id: 'speed', label: '적 이동 속도 (배)', initial: 1, min: Number.MIN_VALUE, step: 'any'},
  {id: 'hp', label: '적 체력 (배)', initial: 1, min: Number.MIN_VALUE, step: 'any'},
  {id: 'attack', label: '적 공격력 (배)', initial: 1, min: Number.MIN_VALUE, step: 'any'},
];
const REASONS = {time: '시간 만료', death: '사망', quit: '직접 종료'};
const count = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 1});

function numericSettings(settings) {
  return Object.fromEntries(Object.entries(settings).map(([id, value]) => [id, Number(value)]));
}

function DpsFields({fields, settings, setSettings, disabled}) {
  return <div className="dps-fields">
    {fields.map(({id, label, min, max, step}) => <label key={id}>
      {label}
      <input type="number" min={min} max={max} step={step || 1} required disabled={disabled} value={settings[id]}
        onChange={event => setSettings(current => ({...current, [id]: event.target.value}))}/>
    </label>)}
  </div>;
}

function storedLogs() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveDpsLog(result) {
  if (!result.dps?.build) return result;
  const log = {schema: 1, id: result.id, gameVersion: GAME_VERSION, ...result.dps};
  try {
    const logs = storedLogs().filter(entry => entry?.id !== log.id);
    localStorage.setItem(LOG_KEY, JSON.stringify([...logs, log]));
    return {...result, log};
  } catch {
    return {...result, log, storageFailed: true};
  }
}

function downloadLogs(logs, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(logs, null, 2)], {type: 'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DpsPracticeLobby({result, disabled, onJoin}) {
  const [settings, setSettings] = useState(() => Object.fromEntries(
    FIELDS.map(({id, initial}) => [id, result?.dps?.settings[id] ?? initial])
  ));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const logs = storedLogs();
  const dps = result?.dps;
  const log = result?.log;
  async function join(event) {
    event.preventDefault();
    const draft = event.nativeEvent.submitter?.value || 'random';
    const next = numericSettings(settings);
    if (draft === 'repeat') next.picks = log.settings.picks;
    setBusy(true);
    setError('');
    try {
      await onJoin(next, draft);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return <>
    {dps && (log || dps.warmupMs > 0) && <section className="dps-result" aria-label="측정 결과">
      <strong>{dps.dps === null ? '측정 구간 미진입' : `평균 ${count.format(dps.dps)} DPS`}</strong>
      <p>{(dps.measuredMs / 1000).toFixed(1)}초 · {count.format(dps.damage)} 피해 · {dps.kills} 처치 · {count.format(dps.damageTaken)} 받은 피해
        {dps.reason && ` · ${REASONS[dps.reason]}`}</p>
      {log && <p>예열 중 {log.warmup.kills} 처치 · 시작 Lv. {log.build.level} · 위협도 {dps.settings.threat}</p>}
      {result.storageFailed && <p role="alert">브라우저에 저장할 공간이 부족합니다. 이 로그를 내려받을 수 있습니다.</p>}
      {!log && <p role="alert">상세 로그를 받아오지 못했습니다.</p>}
      {log && <button type="button" className="mode-switch-btn" onClick={() => downloadLogs(log, 'tourne-sabre-dps.json')}>이 로그 내려받기</button>}
    </section>}
    <form className="dps-form" onSubmit={join}>
      <p>시작 스킬과 증강을 무작위로 뽑거나 직접 고를 수 있습니다. 피해는 전투 시작 10초 뒤부터 집계합니다.</p>
      <DpsFields fields={FIELDS} settings={settings} setSettings={setSettings} disabled={busy}/>
      <button className="mode-switch-btn" type="submit" value="random" disabled={disabled || busy}>무작위로 뽑기</button>
      <button className="mode-switch-btn" type="submit" value="manual" disabled={disabled || busy}>직접 고르기</button>
      {log && <button className="mode-switch-btn" type="submit" value="repeat" disabled={disabled || busy}>
        같은 빌드로 다시 측정 ({log.settings.picks}회)
      </button>}
    </form>
    {error && <p role="alert">{error}</p>}
    {logs.length > 0 && <button type="button" className="mode-switch-btn"
      onClick={() => downloadLogs(logs, 'tourne-sabre-dps-logs.json')}>저장된 로그 {logs.length}개 내려받기</button>}
  </>;
}

function DpsBuild({augments}) {
  const copies = new Map();
  augments.forEach(id => copies.set(id, (copies.get(id) || 0) + 1));
  const names = Array.from(copies, ([id, quantity]) => {
    const name = AUGMENTS.find(augment => augment.id === id)?.name || id;
    return quantity > 1 ? `${name} ×${quantity}` : name;
  });
  return <details><summary>보유 증강</summary><p>{names.join(' · ')}</p></details>;
}

export function DpsReady({run, augments, onStart, onCancel}) {
  const [settings, setSettings] = useState(run.settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exhausted = run.phase === 'exhausted';
  async function begin(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onStart(numericSettings(settings));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return <div className="lobby-layer"><section className="lobby-card dps-ready" aria-label="측정 준비">
    <h2>{exhausted ? '증강 선택 종료' : '전투 준비'}</h2>
    <p>{exhausted ? `제시 가능한 증강을 모두 사용했습니다. ${run.picked}회 선택했습니다.`
      : `증강 선택 ${run.picked}회 · 예열 10초`}</p>
    {augments.length > 0 && <DpsBuild augments={augments}/>}
    {!exhausted && <form className="dps-form" onSubmit={begin}>
      <DpsFields fields={FIELDS.slice(1)} settings={settings} setSettings={setSettings} disabled={busy}/>
      <button type="submit" className="mode-switch-btn" disabled={busy}>전투 시작</button>
    </form>}
    <button type="button" className="mode-switch-btn" disabled={busy} onClick={onCancel}>설정으로 돌아가기</button>
    {error && <p role="alert">{error}</p>}
  </section></div>;
}

export function DpsHud({run}) {
  if (run?.phase !== 'warmup' && run?.phase !== 'measure') return null;
  const warming = run.phase === 'warmup';
  const seconds = warming ? Math.max(0, 10 - run.warmupMs / 1000) : run.measuredMs / 1000;
  return <div className="mode-badge dps-hud" aria-label="실전 DPS">
    {warming ? `예열 ${seconds.toFixed(1)}초 남음` : <>
      <strong>{run.dps === null ? '—' : count.format(run.dps)} DPS</strong>
      <span>{seconds.toFixed(1)} / {run.settings.seconds}초 · {run.kills} 처치</span>
    </>}
  </div>;
}
