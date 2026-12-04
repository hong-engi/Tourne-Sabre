import React, {useCallback, useEffect, useRef, useState} from 'react';
import Canvas, {activateSkill,setAugmentMenu,setManualPause,captureScreenshot,sendPlaytestMemo,chooseAugment,rerollAugment,quitRun,setJoystickMove,setAutoCast as setCanvasAutoCast} from './canvas';
import AugmentPicker from './AugmentPicker';
import GrantNotice from './GrantNotice';
import PauseMenu from './PauseMenu';
import PauseMemo, {isMemoShortcut} from './PauseMemo';
import SkillBar from './SkillBar';
import ThreatHud from './ThreatHud';
import {AugmentHud} from './augmentIcon';
import TouchControls from './TouchControls';
import Scoreboard, {PixelLeaderboard} from './Scoreboard';
import Minimap from './Minimap';
import SettingsMenu, {ModeRecommendation} from './SettingsMenu';
import {FEEDBACK_ENABLED} from './buildFlags';
import DebugConsole, {DEBUG_CONSOLE_ENABLED} from './DebugConsole';
import ControlsTutorial, {tutorialSeen, markTutorialSeen} from './ControlsTutorial';
import {Textbox, loadEasy, saveEasy} from './textbox';
import {loadAutoCast, saveAutoCast} from './Loadout';
import './App.css';
import './pixel-ui.css';
import './augment-picker.css';
import {takeSavedRun} from './updates';
import sabreSprite from './assets/pixel/sabre.png';
import {GAME_VERSION} from './version';
const {offerCount,xpForLevel}=require('./gameRules');
const LOW_SPEC_KEY = 'tourne-sabre-low-spec-mode';

const FIRST_RUN_KEY = 'tourne-sabre-first-run';
const QUICK_DEATH_SECONDS = 60;

function readFirstRun() {
  try { return window.localStorage.getItem(FIRST_RUN_KEY); } catch { return null; }
}

function loadLowSpec() {
  try { return window.localStorage.getItem(LOW_SPEC_KEY) === '1'; } catch (e) { return false; }
}

function saveLowSpec(on) {
  try { window.localStorage.setItem(LOW_SPEC_KEY, on ? '1' : '0'); } catch (e) { /* private mode */ }
}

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

function getHudDerived(hud) {
  const level = hud ? hud.lv : 1;
  const pending = hud ? Math.max(0, offerCount(level, hud.bonusAugments || 0) - (hud.augments || []).length) : 0;
  const xpFloor = xpForLevel(level);
  const xpNext = xpForLevel(level + 1);
  const xpProgress = hud ? Math.min(100, Math.max(0, (hud.xp - xpFloor) / (xpNext - xpFloor) * 100)) : 0;
  const manualPaused = !!(hud && hud.manualPaused);
  const augmentOpen = !!(hud && hud.augmentMenuOpen);
  const paused = manualPaused || (augmentOpen && !hud.augmentLive);
  return {level, pending, xpFloor, xpNext, xpProgress, paused, augmentOpen};
}

export default function App() {
  const myref = useRef({});
  const lobbyEmblem = useRef(null);
  const [active, setActive] = useState(false);
  const [lastRun, setLastRun] = useState(takeSavedRun);
  const [firstRun, setFirstRun] = useState(readFirstRun);
  const [dismissed, setDismissed] = useState([]);
  const dismissRecommendation = kind => setDismissed(previous => previous.includes(kind) ? previous : [...previous, kind]);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [moveHint, setMoveHint] = useState(false);
  const [hud, setHud] = useState(null);
  const [connected, setConnected] = useState(false);
  const [autoCast, setAutoCastState] = useState(loadAutoCast);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [memo, setMemo] = useState(null);
  const [detectedTouch, setDetectedTouch] = useState(initialTouchMode);
  const [touchOverride, setTouchOverride] = useState(() => { const m = loadControlMode(); return m ? m === 'touch' : null; });
  const [touchMoveMode, setTouchMoveModeState] = useState(loadTouchMoveMode);
  const [easy, setEasyState] = useState(loadEasy);
  const [lowSpec, setLowSpecState] = useState(loadLowSpec);
  const setEasy = useCallback(on => { setEasyState(on); saveEasy(on); }, []);
  const setLowSpec = useCallback(on => { setLowSpecState(on); saveLowSpec(on); }, []);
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
    setPauseMenuOpen(false);
    setMemo(null);
    if (typeof setJoystickMove === 'function') setJoystickMove(0, 0);
  };
  const {level, pending, xpFloor, xpNext, xpProgress, paused, augmentOpen} = getHudDerived(hud);
  // Augments granted by another augment (hud.lastAugmentGrant): reveal them once; a grant older than the first sync is ignored.
  const [grantSeen, setGrantSeen] = useState(undefined);
  const grantAt = hud?.lastAugmentGrant?.at;
  useEffect(() => {
    if (!hud) { setGrantSeen(undefined); return; }
    if (grantSeen === undefined) setGrantSeen(grantAt && Date.now() - grantAt > 15000 ? grantAt : 0);
  }, [hud, grantAt, grantSeen]);
  const grantShown = active && !!hud && grantSeen !== undefined && !!grantAt && grantAt !== grantSeen
    && ((hud.lastAugmentGrant.added || []).length > 0 || (hud.lastAugmentGrant.replaced || []).length > 0);
  const grantPausedRef = useRef(false);
  useEffect(() => {
    if (grantShown && !hud?.manualPaused && !hud?.augmentMenuOpen) { grantPausedRef.current = true; setManualPause(true); }
    else if (!grantShown && grantPausedRef.current) { grantPausedRef.current = false; setManualPause(false); }
  }, [grantShown, hud?.manualPaused, hud?.augmentMenuOpen]);
  const controlsPaused = paused || pauseMenuOpen || !!memo?.pausesRun;
  const menuBlocked = pauseMenuOpen || !!memo || moveHint;
  const pauseDisabled = menuBlocked || augmentOpen;

  const openMemo = useCallback(listen => {
    const context = {screen: augmentOpen ? 'augment' : 'play', screenshot: captureScreenshot() || undefined};
    if (augmentOpen && hud?.augmentOffer) context.offer = hud.augmentOffer.options;
    const pausesRun = !augmentOpen;
    setMemo({listen, pausesRun, context});
    if (pausesRun) setManualPause(true);
  }, [augmentOpen, hud]);

  const closeMemo = useCallback(() => {
    setMemo(null);
    if (memo?.pausesRun) setManualPause(false);
  }, [memo]);

  const closePauseMenu = useCallback(() => {
    setPauseMenuOpen(false);
    setManualPause(false);
  }, []);

  const openPauseAugments = useCallback(() => {
    setAugmentMenu(true);
    closePauseMenu();
  }, [closePauseMenu]);

  const openPauseMenu = useCallback(() => {
    if (pauseDisabled) return;
    setPauseMenuOpen(true);
    setManualPause(true);
  }, [pauseDisabled]);

  const quitGame = useCallback(() => {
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
    if (!active || !hud || menuBlocked) return;
    const onKeyDown = e => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (pauseDisabled) return;
        e.preventDefault();
        openPauseMenu();
      } else if (FEEDBACK_ENABLED && isMemoShortcut(e)) {
        e.preventDefault();
        openMemo(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, hud, menuBlocked, pauseDisabled, openPauseMenu, openMemo]);

  const recommendations = [];
  if (lastRun?.slowFrames && !lowSpec && !dismissed.includes('lowSpec')) recommendations.push('lowSpec');
  if (lastRun?.id && lastRun.id === firstRun && !lastRun.easy && lastRun.quit === false &&
      lastRun.playSeconds < QUICK_DEATH_SECONDS && !easy && !dismissed.includes('easy')) recommendations.push('easy');

  const joinRun = runId => {
    if (!firstRun && runId) {
      const firstId = tutorialSeen() ? 'returning' : runId;
      setFirstRun(firstId);
      try { window.localStorage.setItem(FIRST_RUN_KEY, firstId); } catch { /* private mode */ }
    }
    setDismissed([]);
    setActive(true);
    setLastRun(null);
    setScoreboardOpen(false);
  };

  const emblem = <span ref={lobbyEmblem} className="lobby-emblem" aria-hidden="true">
    <img className="pixel-sprite" src={sabreSprite} alt=""/>
    <img className="pixel-sprite" src={sabreSprite} alt=""/>
  </span>;

  return <main className={`game-shell${touchMode ? ' touch-ui' : ''}`}>
    <Canvas myref={myref} onStatus={onStatus} lowSpec={lowSpec}/>
    {!active && <div className={`lobby-layer${lastRun ? ' lobby-layer-results' : ''}`}><div className={`lobby-columns${scoreboardOpen ? ' lobby-columns-open' : ''}`}><section className="lobby-card" aria-label={lastRun ? 'Reign Ended' : 'Tourne Sabre'}>
      <a className="lobby-codex-link" href={`${window.location.pathname}?lab`}><PixelBook/><span>도감</span></a>
      <SettingsMenu recommendations={recommendations} onDismissRecommendation={dismissRecommendation} easy={easy} onEasyChange={setEasy} lowSpec={lowSpec} onLowSpecChange={setLowSpec} controlMode={touchMode ? 'touch' : 'keyboard'} onControlModeChange={setControlMode}
        touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode}
        spellAuto={spellAuto} onSpellAutoChange={setSpellAuto}/>
      {lastRun ? <>{emblem}<h1 id="lobby-title">Reign Ended</h1></> : (
        <h1 id="lobby-title" className="lobby-wordmark" aria-label="TOURNE SABRE">TOURNE {emblem} SABRE</h1>
      )}
      {lastRun && <p className="run-summary" role="status">
        Level {lastRun.lv} / {lastRun.xp}XP
        {Number.isFinite(lastRun.survivalSeconds) && ` / ${formatClock(lastRun.survivalSeconds)}`}
      </p>}
      <Textbox disabled={!connected} easy={easy} emblemRef={lobbyEmblem} onJoin={joinRun}/>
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

    {active && moveHint && <ControlsTutorial touch={touchMode} spellAuto={spellAuto} onClose={closeTutorial}/>}

    {active && hud && <div className="hud-menu-buttons">
      <button type="button" className="hud-pause-btn" onClick={openPauseMenu} disabled={pauseDisabled}
        aria-label="일시정지" title="일시정지 (Esc)">
        <span className="hud-pause-icon" aria-hidden="true"/>
      </button>
      {FEEDBACK_ENABLED && <button type="button" className="hud-memo-btn" onClick={() => openMemo(false)} disabled={menuBlocked}
        title="피드백 (T)">피드백</button>}
      {hud.threat && !touchMode && <ThreatHud threat={hud.threat}/>}
    </div>}

    {active && hud && <div className="mode-hud">
      <Minimap touch={touchMode}/>
      {hud.easy && <span className="mode-badge mode-easy" title="체력 1.5배 · 적 체력 절반 · 경험치 1.3배">쫄보 모드</span>}
    </div>}

    {active && hud && touchMode && <TouchControls skills={hud.skills} augments={hud.augments} autoCast={autoCast} paused={controlsPaused} movePaused={controlsPaused} moveMode={touchMoveMode} onMove={onJoystickMove} onActivate={activateSkill}/>}
    {active && hud && <div className="combat-hud">
      {!touchMode && <SkillBar skills={hud.skills} augments={hud.augments} bonusSkills={hud.bonusSkills} autoCast={autoCast} paused={controlsPaused} onActivate={activateSkill}/>}
      <AugmentHud augments={hud.augments}/>
      <section className="experience-dock" aria-label="체력 및 경험치 상태">
        {touchMode && hud.threat && <ThreatHud threat={hud.threat} touch/>}
        <div className="vitals">
          <div className="vital-bar health-track" role="progressbar" aria-label="Health" aria-valuenow={Math.max(0,Math.ceil(hud.hp))} aria-valuemin={0} aria-valuemax={Math.ceil(hud.hpmax)}>
            <span className="health-fill" style={{width:`${Math.max(0,Math.min(100,(hud.hp/Math.max(1,hud.hpmax))*100))}%`}}/>
            <span className="vital-text"><span>체력</span><span>{Math.max(0,Math.ceil(hud.hp))} / {Math.ceil(hud.hpmax)}</span></span>
          </div>
          <div className="vital-bar experience-track" role="progressbar" aria-label="Experience" aria-valuenow={hud.xp} aria-valuemin={xpFloor} aria-valuemax={xpNext} aria-valuetext={`레벨 ${level}, 다음 레벨까지 ${xpNext - hud.xp} 경험치`}>
            <span className="experience-fill" style={{width:`${xpProgress}%`}}/>
            <span className="vital-text"><span>Lv. {level}</span><span>{hud.xp} / {xpNext} XP</span></span>
          </div>
        </div>
      </section>
    </div>}
    {grantShown && <GrantNotice grant={hud.lastAugmentGrant} owned={hud.augments||[]} augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} onDismiss={()=>setGrantSeen(grantAt)}/>}
    {active && hud && augmentOpen && !grantShown && <AugmentPicker hud={hud} touchMode={touchMode} onChoose={chooseAugment} onReroll={rerollAugment} onClose={()=>setAugmentMenu(false)}/>}
    {active && hud && pauseMenuOpen && (
      <PauseMenu augments={hud.augments||[]} onResume={closePauseMenu} onQuit={quitGame}
        augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} pendingAugments={pending} onChooseAugment={openPauseAugments}
        spellAuto={spellAuto} onSpellAutoChange={setSpellAuto} touchMode={touchMode} touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode}>
        {hud.slowFrames && !lowSpec && !dismissed.includes('lowSpec') && <ModeRecommendation kind="lowSpec"
          onEnable={() => { setLowSpec(true); dismissRecommendation('lowSpec'); }}
          onSkip={() => dismissRecommendation('lowSpec')}/>}
        {DEBUG_CONSOLE_ENABLED && <DebugConsole/>}
      </PauseMenu>
    )}
    {FEEDBACK_ENABLED && active && hud && memo && (
      <PauseMemo listen={memo.listen} context={memo.context} onSave={sendPlaytestMemo} onClose={closeMemo}/>
    )}
  </main>;
}
