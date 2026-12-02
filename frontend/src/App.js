import React, {useCallback, useEffect, useRef, useState} from 'react';
import Canvas, {activateSkill,setAugmentMenu,setManualPause,captureScreenshot,sendPlaytestMemo,chooseAugment,rerollAugment,switchMode,quitRun,setJoystickMove,setAutoCast as setCanvasAutoCast} from './canvas';
import AugmentPicker from './AugmentPicker';
import PauseMemo, {VOICE_MEMO_CODE} from './PauseMemo';
import SkillBar from './SkillBar';
import TouchControls from './TouchControls';
import Scoreboard, {PixelLeaderboard} from './Scoreboard';
import Minimap from './Minimap';
import SettingsMenu from './SettingsMenu';
import {FEEDBACK_ENABLED} from './buildFlags';
import DebugConsole from './DebugConsole';
import ControlsTutorial, {tutorialSeen, markTutorialSeen} from './ControlsTutorial';
import {Textbox, loadEasy, saveEasy} from './textbox';
import {loadAutoCast, saveAutoCast} from './Loadout';
import './App.css';
import './pixel-ui.css';
import './augment-picker.css';
import {takeSavedRun} from './updates';
import sabreSprite from './assets/pixel/sabre.png';
import {GAME_VERSION} from './version';
const {offerCount,xpForLevel,LEARN_PREFIX}=require('./gameRules');

const BOOK_ICON = [
  '.######.',
  '##....##',
  '##.##.##',
  '##....##',
  '##.##.##',
  '##....##',
  '##....##',
  '.######.',
];
const TRIANGLE_ICON = [
  '#....',
  '##...',
  '###..',
  '####.',
  '#####',
  '####.',
  '###..',
  '##...',
  '#....',
];
function PixelBook() {
  const rects = [];
  BOOK_ICON.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className="lobby-codex-icon" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}
function PixelTriangle() {
  const rects = [];
  TRIANGLE_ICON.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className="scoreboard-handle-icon" viewBox="0 0 5 9" width="10" height="18" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}

function formatClock(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

// Phones and tablets default to the touch pad. iPadOS reports itself as a Mac
// and, with a keyboard case, as a fine pointer, so also look for touch points
// on a device that has no hover-capable pointer or that claims to be a Mac.
function initialTouchMode() {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(window.location.search).has('touch')) return true;
  const mq = q => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
  if (mq('(pointer: coarse)')) return true;
  const nav = window.navigator || {};
  const touchPoints = nav.maxTouchPoints || 0;
  if (touchPoints > 1 && /Macintosh/.test(nav.userAgent || '')) return true;
  if (touchPoints > 0 && mq('(any-pointer: coarse)') && !mq('(any-hover: hover)')) return true;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || '')) return true;
  return false;
}

const CONTROL_KEY = 'tourne-sabre-control-mode';
function loadControlMode() {
  try { const v = window.localStorage.getItem(CONTROL_KEY); return v === 'touch' || v === 'keyboard' ? v : null; } catch (e) { return null; }
}
const TOUCH_MOVE_KEY = 'tourne-sabre-touch-move-mode';
function loadTouchMoveMode() {
  try { const v = window.localStorage.getItem(TOUCH_MOVE_KEY); return v === 'follow' ? 'follow' : 'joystick'; } catch (e) { return 'joystick'; }
}

function getHudDerived(hud, memo, moveHint) {
  const level = hud ? hud.lv : 1;
  const mode = (hud && hud.mode) || 'pve';
  const isPvp = mode === 'pvp';
  const pending = hud ? Math.max(0, offerCount(level, hud.bonusAugments || 0) - (hud.augments || []).length) : 0;
  const ownedAugmentCount = hud ? (hud.augments || []).filter(id => !String(id).startsWith(LEARN_PREFIX)).length : 0;
  const xpFloor = xpForLevel(level);
  const xpNext = xpForLevel(level + 1);
  const xpProgress = hud ? Math.min(100, Math.max(0, (hud.xp - xpFloor) / (xpNext - xpFloor) * 100)) : 0;
  const stealthLeft = (hud && hud.stealthLeft) || 0;
  const pveCooldownLeft = (hud && hud.pveCooldownLeft) || 0;
  const pveFreeLeft = (hud && hud.pveFreeLeft) || 0;
  const bossBuffLeft = (hud && hud.bossBuffLeft) || 0;
  const canExitPvp = pveFreeLeft > 0 || pveCooldownLeft <= 0;
  const manualPaused = !!(hud && hud.manualPaused);
  const skillPaused = (hud && hud.augmentMenuOpen && !hud.augmentLive) || manualPaused || stealthLeft > 0;
  const movePaused = !!(hud && ((hud.augmentMenuOpen && !hud.augmentLive) || manualPaused));
  const augmentOpen = !!(hud && !isPvp && hud.augmentMenuOpen);
  const memoShown = !!memo || (manualPaused && !augmentOpen && !isPvp && !moveHint);
  return {level, isPvp, pending, ownedAugmentCount, xpFloor, xpNext, xpProgress, stealthLeft, pveCooldownLeft, pveFreeLeft, bossBuffLeft, canExitPvp, skillPaused, movePaused, augmentOpen, memoShown};
}

export default function App() {
  const myref = useRef({});
  const [active, setActive] = useState(false);
  const [lastRun, setLastRun] = useState(takeSavedRun);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [moveHint, setMoveHint] = useState(false);
  const [hud, setHud] = useState(null);
  const [connected, setConnected] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState('');
  const [autoCast, setAutoCastState] = useState(loadAutoCast);
  // Open memo: {listen, paused, context: {screen, offer, screenshot}}.
  const [memo, setMemo] = useState(null);
  const [detectedTouch, setDetectedTouch] = useState(initialTouchMode);
  const [touchOverride, setTouchOverride] = useState(() => { const m = loadControlMode(); return m ? m === 'touch' : null; });
  const [touchMoveMode, setTouchMoveModeState] = useState(loadTouchMoveMode);
  const [easy, setEasyState] = useState(loadEasy);
  const setEasy = useCallback(on => { setEasyState(on); saveEasy(on); }, []);
  const setControlMode = useCallback(mode => {
    setTouchOverride(mode === 'touch');
    try { window.localStorage.setItem(CONTROL_KEY, mode); } catch (e) { /* private mode */ }
  }, []);
  const setTouchMoveMode = useCallback(mode => {
    const next = mode === 'follow' ? 'follow' : 'joystick';
    setTouchMoveModeState(next);
    try { window.localStorage.setItem(TOUCH_MOVE_KEY, next); } catch (e) { /* private mode */ }
  }, []);
  const touchMode = touchOverride !== null ? touchOverride : detectedTouch;

  useEffect(() => {
    if (typeof setCanvasAutoCast === 'function') setCanvasAutoCast(autoCast);
  }, [autoCast]);

  const spellAuto = Boolean(autoCast.KeyD || autoCast.KeyF);
  const setSpellAuto = useCallback(enabled => {
    const next = {...autoCast, KeyD: enabled, KeyF: enabled};
    setAutoCastState(next);
    saveAutoCast(next);
    if (typeof setCanvasAutoCast === 'function') setCanvasAutoCast(next);
  }, [autoCast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPointerDown = event => {
      if (event.pointerType === 'touch') setDetectedTouch(true);
    };
    window.addEventListener('pointerdown', onPointerDown, {passive: true});
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    const onMedia = event => {
      if (event.matches) setDetectedTouch(true);
    };
    if (media && media.addEventListener) media.addEventListener('change', onMedia);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      if (media && media.removeEventListener) media.removeEventListener('change', onMedia);
    };
  }, []);


  const onStatus = useCallback((next, online) => {
    setHud(next);
    setConnected(online);
  }, []);
  myref.current.appearThis = (result) => {
    setLastRun(result);
    setActive(false);
    setSwitching(false);
    setSwitchError('');
    setMemo(null);
    if (typeof setJoystickMove === 'function') setJoystickMove(0, 0);
  };
  const {level, isPvp, pending, ownedAugmentCount, xpFloor, xpNext, xpProgress, stealthLeft, pveCooldownLeft, pveFreeLeft, bossBuffLeft, canExitPvp, skillPaused, movePaused, augmentOpen, memoShown} = getHudDerived(hud, memo, moveHint);

  const openMemo = useCallback((listen, pause, screen) => {
    const context = {screen, screenshot: FEEDBACK_ENABLED ? (captureScreenshot() || undefined) : undefined};
    if (screen === 'augment' && hud && hud.augmentOffer) context.offer = hud.augmentOffer.options;
    setMemo({listen, paused: pause, context});
    if (pause) setManualPause(true);
  }, [hud]);

  const closeMemo = useCallback(() => {
    const paused = memo ? memo.paused : true;
    setMemo(null);
    if (paused) setManualPause(false);
  }, [memo]);

  // Top-left pause button: same as ESC in PvE. PvP can't pause, so there it
  // only opens the menu (for 게임 종료) while the fight keeps running.
  const pauseDisabled = augmentOpen || moveHint;
  const openPauseMenu = useCallback(() => {
    if (pauseDisabled || memoShown) return;
    openMemo(false, !isPvp, isPvp ? 'pvp' : 'pause');
  }, [pauseDisabled, memoShown, isPvp, openMemo]);

  const quitGame = useCallback(() => {
    setMemo(null);
    if (typeof quitRun === 'function') quitRun();
  }, []);

  // First-run controls tutorial: shown on the first arena entry only (cookie-backed).
  useEffect(() => {
    if (active && !tutorialSeen()) setMoveHint(true);
    if (!active) setMoveHint(false);
  }, [active]);
  // The run stays paused until the player presses 확인 on the tutorial.
  const hudReady = !!hud;
  useEffect(() => {
    if (moveHint && hudReady && typeof setManualPause === 'function') setManualPause(true);
  }, [moveHint, hudReady]);
  const closeTutorial = useCallback(() => { markTutorialSeen(); setMoveHint(false); if (typeof setManualPause === 'function') setManualPause(false); }, []);
  const onJoystickMove = useCallback((x, y) => setJoystickMove(x, y), []);

  useEffect(() => {
    if (!active || !hud) return;
    const onKeyDown = e => {
      if (e.defaultPrevented || memoShown || moveHint) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (isPvp || augmentOpen) return;
        e.preventDefault();
        openMemo(false, true, 'pause');
      } else if (FEEDBACK_ENABLED && e.code === VOICE_MEMO_CODE && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey
        && !(e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]'))) {
        // Voice memo shortcut, everywhere in a run: dictate right away. PvE play
        // pauses; the augment screen is already paused; PvP keeps running.
        e.preventDefault();
        openMemo(true, !isPvp && !augmentOpen, isPvp ? 'pvp' : augmentOpen ? 'augment' : 'play');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, hud, isPvp, augmentOpen, memoShown, openMemo, moveHint]);

  async function handleModeSwitch(target) {
    if (switching) return;
    setSwitching(true);
    setSwitchError('');
    try {
      await switchMode(target);
    } catch (err) {
      setSwitchError(err.message || '모드 전환에 실패했습니다.');
    } finally {
      setSwitching(false);
    }
  }

  return <main className={`game-shell${touchMode ? ' touch-ui' : ''}`}>
    <Canvas myref={myref} onStatus={onStatus}/>
    {!active && <div className={`lobby-layer${lastRun ? ' lobby-layer-results' : ''}`}><div className={`lobby-columns${scoreboardOpen ? ' lobby-columns-open' : ''}`}><section className="lobby-card" aria-label={lastRun ? 'Reign Ended' : 'Tourne Sabre'}>
      <a className="lobby-codex-link" href={`${window.location.pathname}?lab`}><PixelBook/><span>도감</span></a>
      <SettingsMenu easy={easy} onEasyChange={setEasy} controlMode={touchMode ? 'touch' : 'keyboard'} onControlModeChange={setControlMode}
        touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode}
        spellAuto={spellAuto} onSpellAutoChange={setSpellAuto}/>
      <div className="lobby-emblem" aria-hidden="true"><img className="pixel-sprite" src={sabreSprite} alt=""/><img className="pixel-sprite" src={sabreSprite} alt=""/></div>
      {lastRun && <h1 id="lobby-title">Reign Ended</h1>}
      {lastRun && <p className="run-summary" role="status">
        Level {lastRun.lv} / {lastRun.xp}XP
        {Number.isFinite(lastRun.survivalSeconds) && ` / ${formatClock(lastRun.survivalSeconds)}`}
      </p>}
      <Textbox disabled={!connected} easy={easy} autoCast={autoCast} onJoin={() => {setActive(true); setLastRun(null); setScoreboardOpen(false);}}/>
    </section>
    <div className={`scoreboard-drawer${scoreboardOpen ? ' scoreboard-drawer-open' : ''}`} aria-hidden={!scoreboardOpen}>
      <Scoreboard id="lobby-scoreboard" highlightId={lastRun && lastRun.id} refreshKey={lastRun ? `${lastRun.id}-${lastRun.xp}` : ''}/>
    </div>
    <button type="button" className={`scoreboard-handle${scoreboardOpen ? ' scoreboard-handle-open' : ''}`}
      aria-expanded={scoreboardOpen} aria-controls="lobby-scoreboard"
      aria-label={scoreboardOpen ? '순위표 접기' : '순위표 펼치기'}
      title={scoreboardOpen ? '순위표 접기' : '순위표 펼치기'}
      onClick={() => setScoreboardOpen(o => !o)}>
      {scoreboardOpen ? <PixelTriangle/> : <PixelLeaderboard className="scoreboard-handle-leaderboard"/>}
    </button>
    </div>{GAME_VERSION && <span className="game-version">v{GAME_VERSION}</span>}</div>}

    {active && moveHint && <ControlsTutorial touch={touchMode} onClose={closeTutorial}/>}

    {active && hud && <button type="button" className="hud-pause-btn" onClick={openPauseMenu} disabled={pauseDisabled || memoShown}
      aria-label={isPvp ? '메뉴 (PvP는 멈추지 않음)' : '일시정지'} title={isPvp ? '메뉴 · 게임 종료' : '일시정지 (ESC)'}>
      <span className="hud-pause-icon" aria-hidden="true"/>
    </button>}

    {active && hud && <div className="mode-hud" aria-label="게임 모드 상태">
      <Minimap touch={touchMode}/>
      <div className="mode-hud-row">
        <span className={`mode-badge ${isPvp?'mode-pvp':'mode-pve'}`}>{isPvp ? 'PvP 멀티' : 'PvE 솔로'}</span>
        {hud.easy && <span className="mode-badge mode-easy" title={isPvp ? 'PvP에서는 쫄보 모드 효과가 적용되지 않습니다.' : '체력 1.5배 · 적 체력 절반 · 경험치 2배'}>{isPvp ? '쫄보 (PvP 미적용)' : '쫄보 모드'}</span>}
        {!isPvp ? (
          <button type="button" className="mode-switch-btn" disabled={switching} onClick={()=>handleModeSwitch('pvp')}>
            {switching ? '이동 중…' : 'PvP로 이동'}
          </button>
        ) : (
          <button type="button" className={`mode-switch-btn ${pveFreeLeft>0?'mode-switch-free':''}`} disabled={switching || !canExitPvp} onClick={()=>handleModeSwitch('pve')}>
            {switching ? '이동 중…' : pveFreeLeft > 0 ? `PvE로 이동 (무료 ${Math.ceil(pveFreeLeft/1000)}s)` : pveCooldownLeft > 0 ? `PvE 전환 ${formatClock(Math.ceil(pveCooldownLeft / 1000))}` : 'PvE로 이동'}
          </button>
        )}
      </div>
      {stealthLeft > 0 && <div className="mode-pill mode-pill-stealth">은신 {(stealthLeft/1000).toFixed(1)}초 · 이동만 가능</div>}
      {bossBuffLeft > 0 && <div className="mode-pill mode-pill-buff">보스 처치 버프 {Math.ceil(bossBuffLeft/1000)}초 (+25% 공 · +15% 이속)</div>}
      {switchError && <div className="mode-pill mode-pill-error" role="alert">{switchError}</div>}
    </div>}

    {active && hud && (touchMode
      ? <TouchControls skills={hud && hud.skills} augments={hud && hud.augments} autoCast={autoCast} paused={skillPaused} movePaused={movePaused} moveMode={touchMoveMode} onMove={onJoystickMove} onActivate={activateSkill}/>
      : <SkillBar skills={hud && hud.skills} augments={hud && hud.augments} bonusSkills={hud && hud.bonusSkills} autoCast={autoCast} paused={skillPaused} onActivate={activateSkill}/>
    )}
    {active && hud && <section className="experience-dock" aria-label="경험치 상태">
      {hud.threat&&<div className="threat-hud" title="레벨에 따라 적이 강해집니다"><span>위협 {hud.threat.level}</span><span>{isPvp ? '주변 최대 레벨 기준' : '내 레벨 기준'}</span></div>}
      <div className="health-hud" title="체력">
        <div className="health-label"><span>HP</span><span>{Math.max(0,Math.ceil(hud.hp))} / {Math.ceil(hud.hpmax)}</span></div>
        <div className="health-track" role="progressbar" aria-label="Health" aria-valuenow={Math.max(0,Math.ceil(hud.hp))} aria-valuemin={0} aria-valuemax={Math.ceil(hud.hpmax)}>
          <span className="health-fill" style={{width:`${Math.max(0,Math.min(100,(hud.hp/Math.max(1,hud.hpmax))*100))}%`}}/>
        </div>
      </div>
      <div className="experience-label">
        <span>Lv. {level} {isPvp ? (
          <button className="augment-open augment-locked" disabled title="PvP에서는 증강을 선택할 수 없습니다">증강 {pending?`+${pending}`:ownedAugmentCount} (PvE 전용)</button>
        ) : (
          <button className={`augment-open ${pending?"augment-pending":""}`} onClick={()=>setAugmentMenu(true)}>증강 {pending?`+${pending}`:ownedAugmentCount}</button>
        )}</span>
        <span>{hud.xp} / {xpNext} XP</span>
      </div>
      <div className="experience-track" role="progressbar" aria-label="Experience" aria-valuenow={hud.xp} aria-valuemin={xpFloor} aria-valuemax={xpNext} aria-valuetext={`레벨 ${level}, 다음 레벨까지 ${xpNext - hud.xp} 경험치`}>
        <span className="experience-fill" style={{width:`${xpProgress}%`}}/>
      </div>
    </section>}
    {active && hud && !isPvp && hud.augmentMenuOpen && <AugmentPicker hud={hud} onChoose={chooseAugment} onReroll={rerollAugment} onClose={()=>setAugmentMenu(false)}/>}
    {FEEDBACK_ENABLED && active && hud && !isPvp && <DebugConsole/>}
    {active && hud && memoShown && (
      <PauseMemo listen={!!(memo && memo.listen)} paused={memo ? memo.paused : true} context={memo ? memo.context : undefined} augments={hud.augments||[]} onSave={sendPlaytestMemo} onResume={closeMemo} onQuit={quitGame}
        augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments}
        spellAuto={spellAuto} onSpellAutoChange={setSpellAuto} touchMode={touchMode} touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode}/>
    )}
  </main>;
}
