import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import Canvas, {activateSkill,setAugmentMenu,setManualPause,captureScreenshot,sendPlaytestMemo,chooseAugment,rerollAugment,banAugment,chooseSynergyFocus,reviveRun,declineRevive,quitRun,finishTutorial,confirmTutorial,setJoystickMove,startDpsRun,makePlayer,setAutoCast as setCanvasAutoCast} from './canvas';
import {MetaTreeDockButton, ShardCounter} from './MetaTreeModal';
import AugmentPicker from './AugmentPicker';
import GrantNotice from './GrantNotice';
import PauseMenu from './PauseMenu';
import PauseMemo, {isMemoShortcut} from './PauseMemo';
import ReviewModal from './ReviewModal';
import RevivePrompt from './RevivePrompt';
import {CoinCounter, CoinShower} from './CoinShower';
import SkillBar from './SkillBar';
import ThreatHud from './ThreatHud';
import {AugmentHud} from './augmentIcon';
import TouchControls, {loadTouchMoveMode, TOUCH_MOVE_KEY, useDetectedTouch} from './TouchControls';
import Scoreboard, {PixelLeaderboard} from './Scoreboard';
import Minimap from './Minimap';
import SettingsMenu, {DIFFICULTY_LABELS, DifficultySelector, ModeRecommendation, SettingsButton} from './SettingsMenu';
import {FEEDBACK_ENABLED} from './buildFlags';
import DebugConsole, {DEBUG_CONSOLE_ENABLED} from './DebugConsole';
import {DpsHud,DpsPracticeLobby,DpsReady,saveDpsLog} from './DpsPractice';
import ControlsTutorial, {getTutorialStep, TutorialComplete} from './ControlsTutorial';
import {Textbox, loadDifficulty, saveDifficulty, loadNickname, saveNickname} from './textbox';
import {loadAutoCast, saveAutoCast} from './Loadout';
import './App.css';
import './pixel-ui.css';
import './augment-picker.css';
import {takeSavedRun} from './updates';
import {readPersonalBest} from './personalBest';
import AccountPanel, {useAccount} from './AccountPanel';
import sabreSprite from './assets/pixel/sabre.png';
import VersionHistory from './VersionHistory';
import {dotHealthBands} from './debuffFx';
const {offerCount,xpForLevel}=require('./gameRules');
const {compileMeta,isDifficultyUnlocked}=require('./metaTree');
const {getMetaState,subscribeMeta}=require('./metaStore');
function formatRunShards(run) { return run && run.runShards > 0 ? ` / 결정 +${run.runShards}` : ''; }
const LOW_SPEC_KEY = 'tourne-sabre-low-spec-mode';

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
function PixelBook() {
  const rects = [];
  BOOK_ICON.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className="lobby-codex-icon" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}
function PixelTriangle() {
  return <svg className="scoreboard-handle-icon" viewBox="0 0 5 9" width="10" height="18" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path d="M0 0h1v1h1v1h1v1h1v1h1v1H4v1H3v1H2v1H1v1H0z"/>
  </svg>;
}
function PixelReview() {
  return <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path fill="currentColor" fillRule="evenodd" d="M1 2h14v10H7l-4 3v-3H1zm2 2v6h2v1l2-1h6V4zm1 1h8v1H4zm0 3h6v1H4z"/>
  </svg>;
}

function formatClock(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(seconds % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

const CONTROL_KEY = 'tourne-sabre-control-mode';
function loadControlMode() {
  try { const v = window.localStorage.getItem(CONTROL_KEY); return v === 'touch' || v === 'keyboard' ? v : null; } catch (e) { return null; }
}

function getHudDerived(hud, active, dpsPractice) {
  const level = hud ? hud.lv : 1;
  const pending = hud && (!hud.dps || hud.dps.phase === 'draft') ? Math.max(0, offerCount(level, hud.bonusAugments || 0) - (hud.augments || []).length) : 0;
  const xpFloor = xpForLevel(level);
  const xpNext = xpForLevel(level + 1);
  const xpProgress = hud ? Math.min(100, Math.max(0, (hud.xp - xpFloor) / (xpNext - xpFloor) * 100)) : 0;
  const manualPaused = !!(hud && hud.manualPaused);
  const augmentOpen = !!(hud && hud.augmentMenuOpen);
  const paused = manualPaused || (augmentOpen && !hud.augmentLive);
  const reviveScene = active && !dpsPractice && !!hud?.revivePrompt;
  const showCombatHud = active && hud && !reviveScene;
  return {level, pending, xpFloor, xpNext, xpProgress, paused, augmentOpen, reviveScene, showCombatHud};
}

function getBattleControls(hud, paused, pauseMenuOpen, augmentOpen, memo, tutorialComplete) {
  const dpsReady = hud?.dps?.phase === 'ready' || hud?.dps?.phase === 'exhausted';
  const controlsPaused = paused || pauseMenuOpen || !!memo?.pausesRun || tutorialComplete;
  const menuBlocked = pauseMenuOpen || !!hud?.revivePrompt || !!memo || tutorialComplete || dpsReady;
  return {dpsReady, controlsPaused, menuBlocked, pauseDisabled: menuBlocked || augmentOpen};
}

function DpsLobby({result, connected, transportError, onJoin}) {
  return <div className="lobby-layer"><section className="lobby-card dps-card" aria-labelledby="dps-title">
    <a href={window.location.pathname}>로비</a>
    <h1 id="dps-title">실전 DPS 실험</h1>
    {!connected && transportError && <p role="alert">로컬 게임 연결 오류 {transportError}</p>}
    <DpsPracticeLobby result={result} disabled={!connected} onJoin={onJoin}/>
  </section></div>;
}

function shouldShowGrant(active, hud, grantSeen, grantAt) {
  return active && !!hud && grantSeen !== undefined && !!grantAt && grantAt !== grantSeen
    && ((hud.lastAugmentGrant.added || []).length > 0 || (hud.lastAugmentGrant.replaced || []).length > 0);
}

function useTutorialCooldown(hud, tutorialStep, controlsPaused, augmentOpen) {
  const cooldownLesson = tutorialStep === 'level' && hud.tutorialCast === 2;
  const reverseCoolingDown = cooldownLesson && hud.skills?.some(skill => skill.id === 'reverse' && !skill.active && !skill.locked && skill.remaining > 0);
  const [showTutorialCooldown, setShowTutorialCooldown] = useState(false);
  useEffect(() => {
    if (!cooldownLesson) setShowTutorialCooldown(false);
    else if (reverseCoolingDown && !controlsPaused && !augmentOpen) setShowTutorialCooldown(true);
  }, [cooldownLesson, reverseCoolingDown, controlsPaused, augmentOpen]);
  return cooldownLesson && showTutorialCooldown ? 'reverse' : null;
}

function CombatVitals({hud, level, xpFloor, xpNext, xpProgress, recordNotice}) {
  const hpFraction = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.hpmax)));
  const dotBands = dotHealthBands(hud.dotDamage, hud.hpmax, hpFraction);
  return <div className="vitals">
    <div className="vital-bar health-track" role="progressbar" aria-label="Health" aria-valuenow={Math.max(0,Math.ceil(hud.hp))} aria-valuemin={0} aria-valuemax={Math.ceil(hud.hpmax)}>
      <span className="health-layers" style={{'--health-fraction':hpFraction}} aria-hidden="true">
        <span className="health-loss"/>
        <span className="health-fill"/>
        {dotBands.map(({kind,start,width,color})=><span key={kind} className="health-dot" style={{left:`${start*100}%`,width:`${width*100}%`,backgroundColor:color}}/>)}
      </span>
      <span className="vital-text"><span>체력</span><span>{Math.max(0,Math.ceil(hud.hp))} / {Math.ceil(hud.hpmax)}</span></span>
    </div>
    <div className={`vital-bar experience-track${recordNotice ? ' experience-track-record' : ''}`} role="progressbar" aria-label="Experience" aria-valuenow={hud.xp} aria-valuemin={xpFloor} aria-valuemax={xpNext} aria-valuetext={`레벨 ${level}, 다음 레벨까지 ${xpNext - hud.xp} 경험치`}>
      <span className="experience-fill" style={{width:`${xpProgress}%`}}/>
      <span className="vital-text"><span>Lv. {level}</span><span>{hud.xp} / {xpNext} XP</span></span>
    </div>
    {recordNotice && <span className="personal-best-notice" role="status">개인 최고 기록 경신!</span>}
  </div>;
}

export default function App({dpsPractice = false}) {
  const myref = useRef({});
  const [guestNickname, setGuestNickname] = useState(() => dpsPractice ? '' : loadNickname());
  const account = useAccount(!dpsPractice, guestNickname);
  const {tutorialCompleted, rememberTutorial} = account;
  const openAccountMenu = useRef(null);
  const nickname = account.nickname ?? guestNickname;
  const changeNickname = value => {
    if (account.id) return account.saveNickname(value);
    setGuestNickname(value);
    saveNickname(value);
  };
  const recordAttempt = useRef(null);
  const [recordNotice, setRecordNotice] = useState(false);
  const lobbyEmblem = useRef(null);
  const lobbyCard = useRef(null);
  const previousLobbyHeight = useRef(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [lastRun, setLastRun] = useState(() => dpsPractice ? null : takeSavedRun());
  const [dismissed, setDismissed] = useState([]);
  const dismissRecommendation = kind => setDismissed(previous => previous.includes(kind) ? previous : [...previous, kind]);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [runTutorial, setRunTutorial] = useState(false);
  const [tutorialBusy, setTutorialBusy] = useState(false);
  const [tutorialError, setTutorialError] = useState('');
  const [hud, setHud] = useState(null);
  const [connected, setConnected] = useState(false);
  const [transportError, setTransportError] = useState('');
  const [autoCast, setAutoCastState] = useState(loadAutoCast);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [endRunReviewInvite, setEndRunReviewInvite] = useState(false);
  const chooseReviveAction = choice => {
    if (choice === 'revive') reviveRun();
    else if (choice === 'end') setEndRunReviewInvite(true);
  };
  const closeReview = useCallback(() => {
    setReviewOpen(false);
    setEndRunReviewInvite(false);
    if (endRunReviewInvite) declineRevive();
  }, [endRunReviewInvite]);
  const [memo, setMemo] = useState(null);
  const detectedTouch = useDetectedTouch();
  const [touchOverride, setTouchOverride] = useState(() => { const m = loadControlMode(); return m ? m === 'touch' : null; });
  const [touchMoveMode, setTouchMoveModeState] = useState(loadTouchMoveMode);
  const [preferredDifficulty, setDifficultyState] = useState(loadDifficulty);
  const [meta, setMeta] = useState(() => compileMeta(getMetaState()));
  const difficulty = isDifficultyUnlocked(meta, preferredDifficulty) ? preferredDifficulty : 'normal';
  useEffect(() => {
    const unsubscribe = subscribeMeta(next => setMeta(compileMeta(next.metaState)));
    setMeta(compileMeta(getMetaState()));
    return unsubscribe;
  }, []);
  const [lowSpec, setLowSpecState] = useState(loadLowSpec);
  const setDifficulty = useCallback(value => { setDifficultyState(value); saveDifficulty(value); }, []);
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

  const onStatus = useCallback((next, online, error) => {
    if (next && !dpsPractice && !next.tutorialRun && !next.dps && next.mode !== 'pvp') {
      if (!recordAttempt.current) recordAttempt.current = {best: readPersonalBest(next.difficulty, myref.current.recordAccountId), announced: false};
      const attempt = recordAttempt.current;
      if (!attempt.announced && attempt.best !== null && next.xp > attempt.best) {
        attempt.announced = true;
        setRecordNotice(true);
      }
    }
    setHud(next);
    setConnected(online);
    setTransportError(error || '');
  }, [dpsPractice]);
  useEffect(() => {
    if (!recordNotice) return;
    const timeout = window.setTimeout(() => setRecordNotice(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [recordNotice]);
  myref.current.appearThis = (result) => {
    setLastRun(result.dps ? saveDpsLog(result) : result);
    setActive(false);
    setRunTutorial(false);
    setPauseMenuOpen(false);
    setMemo(null);
    if (typeof setJoystickMove === 'function') setJoystickMove(0, 0);
  };
  myref.current.saveBest = (difficulty, xp, runId) => account.saveBest(myref.current.recordAccountId, difficulty, xp, runId);
  const {level, pending, xpFloor, xpNext, xpProgress, paused, augmentOpen, reviveScene, showCombatHud} = getHudDerived(hud, active, dpsPractice);
  // Augments granted by another augment (hud.lastAugmentGrant): reveal them once; a grant older than the first sync is ignored.
  const [grantSeen, setGrantSeen] = useState(undefined);
  const grantAt = hud?.lastAugmentGrant?.at;
  useEffect(() => {
    if (!hud) { setGrantSeen(undefined); return; }
    if (grantSeen === undefined) setGrantSeen(grantAt && Date.now() - grantAt > 15000 ? grantAt : 0);
  }, [hud, grantAt, grantSeen]);
  const grantShown = shouldShowGrant(active, hud, grantSeen, grantAt);
  const grantPausedRef = useRef(false);
  useEffect(() => {
    if (grantShown && !hud?.manualPaused && !hud?.augmentMenuOpen) { grantPausedRef.current = true; setManualPause(true); }
    else if (!grantShown && grantPausedRef.current) { grantPausedRef.current = false; setManualPause(false); }
  }, [grantShown, hud?.manualPaused, hud?.augmentMenuOpen]);
  const tutorialStep = active && runTutorial ? getTutorialStep(hud) : null;
  const tutorialComplete = tutorialStep === 'complete';
  const {dpsReady, controlsPaused, menuBlocked, pauseDisabled} = getBattleControls(hud, paused, pauseMenuOpen, augmentOpen, memo, tutorialComplete);
  const highlightCooldown = useTutorialCooldown(hud, tutorialStep, controlsPaused, augmentOpen);

  const openMemo = useCallback((listen, fromPause = false) => {
    const context = {screen: augmentOpen ? 'augment' : fromPause ? 'pause' : 'play', screenshot: captureScreenshot() || undefined};
    if (augmentOpen && hud?.augmentOffer) context.offer = hud.augmentOffer.options;
    const pausesRun = !augmentOpen && !fromPause;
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

  const openPauseMemo = useCallback(() => openMemo(true, true), [openMemo]);

  const quitGame = useCallback(() => {
    if (typeof quitRun === 'function') quitRun();
  }, []);

  useEffect(() => {
    if (tutorialComplete) rememberTutorial(myref.current.recordAccountId);
  }, [tutorialComplete, rememberTutorial]);

  const chooseAfterTutorial = async restart => {
    if (tutorialBusy) return;
    setTutorialBusy(true);
    setTutorialError('');
    try {
      await finishTutorial(restart);
      setRunTutorial(false);
      if (restart) setHud(null);
    } catch {
      setTutorialError('서버와 연결하지 못했습니다. 다시 시도해 주세요.');
    } finally {
      setTutorialBusy(false);
    }
  };
  const onJoystickMove = useCallback((x, y) => setJoystickMove(x, y), []);

  useEffect(() => {
    if (!active || !hud || menuBlocked) return;
    const onKeyDown = e => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.key === 'Escape' || e.code === 'Escape') {
        if (pauseDisabled) return;
        e.preventDefault();
        openPauseMenu();
      } else if (FEEDBACK_ENABLED && !dpsPractice && isMemoShortcut(e)) {
        e.preventDefault();
        openMemo(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, hud, menuBlocked, pauseDisabled, openPauseMenu, openMemo, dpsPractice]);

  const recommendations = [];
  if (lastRun?.slowFrames && !lowSpec && !dismissed.includes('lowSpec')) recommendations.push('lowSpec');
  const recommendationKey = recommendations.join('|');

  const changeLobbyView = useCallback((open, animate = true) => {
    previousLobbyHeight.current = animate ? lobbyCard.current?.getBoundingClientRect().height : null;
    setSettingsOpen(open);
  }, []);

  useLayoutEffect(() => {
    const from = previousLobbyHeight.current;
    previousLobbyHeight.current = null;
    const card = lobbyCard.current;
    if (!card || from == null) return undefined;
    card.parentElement.querySelector('.settings-button')?.focus({preventScroll: true});
    const to = card.getBoundingClientRect().height;
    if (!from || from === to || typeof card.animate !== 'function'
      || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return undefined;
    const animation = card.animate([
      {height: `${from}px`, overflow: 'clip'},
      {height: `${to}px`, overflow: 'clip'},
    ], {duration: 250, easing: 'cubic-bezier(.22, 1, .36, 1)'});
    return () => animation.cancel();
  }, [settingsOpen]);

  useEffect(() => {
    if (recommendationKey) changeLobbyView(true);
  }, [recommendationKey, changeLobbyView]);

  useEffect(() => {
    if (!settingsOpen) return undefined;
    const onKey = event => {
      if (event.defaultPrevented || event.key !== 'Escape') return;
      event.preventDefault();
      changeLobbyView(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen, changeLobbyView]);

  const joinRun = (_runId, requestedTutorial) => {
    myref.current.recordAccountId = account.id;
    recordAttempt.current = null;
    setRecordNotice(false);
    setDismissed([]);
    setRunTutorial(!!requestedTutorial);
    setTutorialError('');
    setActive(true);
    setLastRun(null);
    setScoreboardOpen(false);
  };
  const joinDps = async (settings, draft) => {
    await makePlayer('DPS','normal',false,settings,draft);
    joinRun(null,false);
  };

  const emblem = <span ref={lobbyEmblem} className="lobby-emblem" aria-hidden="true">
    <img className="pixel-sprite" src={sabreSprite} alt=""/>
    <img className="pixel-sprite" src={sabreSprite} alt=""/>
  </span>;

  const tutorialInPicker = tutorialStep === 'pick';
  const tutorial = tutorialStep && !menuBlocked && !grantShown
    ? <ControlsTutorial step={tutorialStep} picks={hud.augments?.length || 0} cast={hud.tutorialCast} carouselCasts={hud.tutorialCarouselCasts} emberPending={hud.tutorialEmberPending} result={hud.tutorialResult}
        confirmPending={hud.tutorialConfirm} onConfirm={confirmTutorial}
        touch={touchMode} touchMoveMode={touchMoveMode} spellAuto={!!autoCast.KeyD}
        requiredPick={hud.augmentOffer?.requiredPick ?? hud.augmentOffer?.options?.[0]}/>
    : null;
  const arenaTutorial = !tutorialInPicker && !controlsPaused && !augmentOpen ? tutorial : null;
  const highlightExperience = !!arenaTutorial && tutorialStep === 'pickup' && hud.tutorialConfirm;
  const guestScoreDifficulty = !account.id && lastRun?.scoreEligible && lastRun.recordAccountId == null
    ? lastRun.difficulty : null;

  return <main className={`game-shell${touchMode ? ' touch-ui' : ''}${highlightExperience ? ' tutorial-experience-active' : ''}`}>
    <Canvas myref={myref} onStatus={onStatus} lowSpec={lowSpec}/>
    {!active && dpsPractice && <DpsLobby result={lastRun} connected={connected} transportError={transportError} onJoin={joinDps}/>}
    {!active && !dpsPractice && <div className={`lobby-layer${lastRun ? ' lobby-layer-results' : ''}`}><div className={`lobby-columns${scoreboardOpen ? ' lobby-columns-open' : ''}`} data-lobby-difficulty={difficulty}><section ref={lobbyCard} className={`lobby-card${settingsOpen ? ' lobby-card-settings' : ''}`} aria-label={settingsOpen ? '설정' : lastRun ? 'Reign Ended' : 'Tourne Sabre'}>
      {account.coinsReady && <div className="lobby-currencies" role="group" aria-label="보유 재화">
        <CoinCounter/>
        <ShardCounter/>
      </div>}
      {!settingsOpen && <>
        {lastRun ? <>{emblem}<h1 id="lobby-title">Reign Ended</h1></> : (
          <h1 id="lobby-title" className="lobby-wordmark" aria-label="TOURNE SABRE">{emblem}<span>TOURNE SABRE</span></h1>
        )}
        {lastRun && <p className="run-summary" role="status">
          Level {lastRun.lv} / {lastRun.xp}XP
          {Number.isFinite(lastRun.survivalSeconds) && ` / ${formatClock(lastRun.survivalSeconds)}`}
          {lastRun.revives > 0 && ` / 부활 ${lastRun.revives}회`}
          {formatRunShards(lastRun)}
        </p>}
        {guestScoreDifficulty && account.canSignIn && <div className="run-score-save">
          <span>다른 기기에서도 최고 점수를 확인하세요.</span>
          <button type="button" className="mode-switch-btn" aria-haspopup="dialog"
            onClick={() => openAccountMenu.current?.()}>Google로 기록 저장</button>
        </div>}
        {!connected && transportError && <p role="alert">로컬 게임을 시작할 수 없습니다: {transportError}</p>}
        <DifficultySelector difficulty={difficulty} unlockedDifficulties={meta.unlockedDifficulties} onChange={setDifficulty}/>
      </>}
      <Textbox nickname={nickname} disabled={!connected} difficulty={difficulty} emblemRef={lobbyEmblem} firstTutorial={!tutorialCompleted} onJoin={joinRun}
        renderSettings={settingsOpen ? tutorialAction => <SettingsMenu key={account.id} onBack={() => changeLobbyView(false)}
          recommendations={recommendations} onDismissRecommendation={dismissRecommendation}
          lowSpec={lowSpec} onLowSpecChange={setLowSpec} controlMode={touchMode ? 'touch' : 'keyboard'} onControlModeChange={setControlMode}
          touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode} spellAuto={spellAuto} onSpellAutoChange={setSpellAuto}
          nickname={nickname} onNicknameChange={changeNickname} nicknameSaved={!account.id || account.nickname !== null}
          savingNickname={account.savingNickname} nicknameSaveFailed={account.nicknameSaveFailed}
          tutorialAction={tutorialAction?.(() => changeLobbyView(false, false))}/> : undefined}/>
    </section>
    <nav className="lobby-dock" aria-label="메인 메뉴">
      <AccountPanel account={account} openRef={openAccountMenu} guestScoreDifficulty={guestScoreDifficulty}/>
      <a className="lobby-dock-button" href={`${window.location.pathname}?lab`}><PixelBook/><span>도감</span></a>
      <MetaTreeDockButton/>
      <SettingsButton expanded={settingsOpen} onClick={() => changeLobbyView(!settingsOpen)}/>
      <button type="button" className="lobby-dock-button" onClick={() => setReviewOpen(true)}><PixelReview/><span>리뷰 남기기</span></button>
    </nav>
    <div className={`scoreboard-drawer${scoreboardOpen ? ' scoreboard-drawer-open' : ''}`} aria-hidden={!scoreboardOpen}>
      <Scoreboard id="lobby-scoreboard" accountId={account.id} difficulty={difficulty} lastRun={lastRun}/>
    </div>
    <button type="button" className={`scoreboard-handle${scoreboardOpen ? ' scoreboard-handle-open' : ''}`}
      aria-expanded={scoreboardOpen} aria-controls="lobby-scoreboard"
      aria-label={scoreboardOpen ? '순위표 접기' : '순위표 펼치기'}
      title={scoreboardOpen ? '순위표 접기' : '순위표 펼치기'}
      onClick={() => setScoreboardOpen(open => !open)}>
      {scoreboardOpen ? <PixelTriangle/> : <PixelLeaderboard className="scoreboard-handle-leaderboard"/>}
    </button>
    </div></div>}
    {!active && !dpsPractice && <VersionHistory/>}
    <CoinShower/>
    {active && dpsReady && !grantShown && <DpsReady run={hud.dps} augments={hud.augments} onStart={startDpsRun} onCancel={quitGame}/>}

    {highlightExperience && <div className="tutorial-experience-shade" aria-hidden="true"/>}
    {arenaTutorial}

    {active && transportError && <p className="transport-error" role="alert">로컬 게임 연결 오류: {transportError}</p>}

    {showCombatHud && <div className="hud-menu-buttons">
      <button type="button" className="hud-pause-btn" onClick={openPauseMenu} disabled={pauseDisabled}
        aria-label="일시정지" title="일시정지 (Esc)">
        <span className="hud-pause-icon" aria-hidden="true"/>
      </button>
      {FEEDBACK_ENABLED && !dpsPractice && <button type="button" className="hud-memo-btn" onClick={() => openMemo(false)} disabled={menuBlocked}
        title="피드백 (T)">피드백</button>}
      {hud.threat && !touchMode && <ThreatHud threat={hud.threat}/>}
      <DpsHud run={hud.dps}/>
    </div>}

    {showCombatHud && <div className="mode-hud">
      <Minimap touch={touchMode}/>
      {DIFFICULTY_LABELS[hud.difficulty] && !hud.dps && !hud.tutorialRun &&
        <span className="mode-badge" data-difficulty={hud.difficulty}>{DIFFICULTY_LABELS[hud.difficulty]} 모드</span>}
      {hud.tutorialRun && <span className="mode-badge">기록 미반영</span>}
      {!hud.dps && !hud.tutorialRun && <ShardCounter className="shard-counter-hud" value={hud.runWallet}/>}
    </div>}

    {showCombatHud && touchMode && <TouchControls skills={hud.skills} augments={hud.augments} autoCast={autoCast} paused={controlsPaused} movePaused={controlsPaused} moveMode={touchMoveMode} onMove={onJoystickMove} onActivate={activateSkill} highlightCooldown={highlightCooldown}/>}
    {showCombatHud && <div className="combat-hud">
      {!touchMode && <SkillBar skills={hud.skills} augments={hud.augments} bonusSkills={hud.bonusSkills} autoCast={autoCast} paused={controlsPaused} onActivate={activateSkill} highlightCooldown={highlightCooldown}/>}
      <AugmentHud augments={hud.augments}/>
      <section className="experience-dock" aria-label="체력 및 경험치 상태">
        {touchMode && hud.threat && <ThreatHud threat={hud.threat} touch/>}
        <CombatVitals hud={hud} level={level} xpFloor={xpFloor} xpNext={xpNext} xpProgress={xpProgress} recordNotice={recordNotice}/>
      </section>
    </div>}
    {!reviveScene && grantShown && <GrantNotice grant={hud.lastAugmentGrant} owned={hud.augments||[]} augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} onDismiss={()=>setGrantSeen(grantAt)}/>}
    {showCombatHud && augmentOpen && !grantShown && <AugmentPicker hud={hud} touchMode={touchMode} onChoose={chooseAugment} onReroll={rerollAugment} onBan={banAugment} onChooseSynergyFocus={chooseSynergyFocus} onClose={()=>setAugmentMenu(false)}
      tutorialGuide={tutorialInPicker ? tutorial : null} onCancelDraft={dpsPractice?quitGame:undefined}/>}
    {tutorialComplete && <TutorialComplete onChoose={chooseAfterTutorial} busy={tutorialBusy} error={tutorialError}/>}
    {showCombatHud && pauseMenuOpen && (
      <PauseMenu augments={hud.augments||[]} onResume={closePauseMenu} onQuit={quitGame} onOpenMemo={FEEDBACK_ENABLED&&!dpsPractice?openPauseMemo:undefined} memoOpen={!!memo}
        augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} pendingAugments={pending} onChooseAugment={openPauseAugments}
        spellAuto={spellAuto} onSpellAutoChange={setSpellAuto} touchMode={touchMode} touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode}>
        {hud.slowFrames && !lowSpec && !dismissed.includes('lowSpec') && <ModeRecommendation kind="lowSpec"
          onEnable={() => { setLowSpec(true); dismissRecommendation('lowSpec'); }}
          onSkip={() => dismissRecommendation('lowSpec')}/>}
        {DEBUG_CONSOLE_ENABLED && !dpsPractice && <DebugConsole/>}
      </PauseMenu>
    )}
    {reviveScene && !hud.revivePrompt.animating && !reviewOpen && <RevivePrompt cost={hud.revivePrompt.cost} busy={hud.reviveBusy}
      reviewInvite={endRunReviewInvite} onChoose={chooseReviveAction} onSkip={closeReview} onReview={() => setReviewOpen(true)}/>}
    {reviewOpen && <ReviewModal nickname={nickname} lastRun={active ? hud : lastRun} onClose={closeReview}/>}
    {FEEDBACK_ENABLED && showCombatHud && memo && (
      <PauseMemo augments={hud.augments||[]} context={memo.context} onSave={sendPlaytestMemo} onClose={closeMemo}/>
    )}
  </main>;
}
