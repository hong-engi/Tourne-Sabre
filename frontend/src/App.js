import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import Canvas, {activateSkill,setAugmentMenu,setManualPause,captureScreenshot,sendPlaytestMemo,chooseAugment,rerollAugment,chooseSynergyFocus,reviveRun,declineRevive,quitRun,finishTutorial,confirmTutorial,setJoystickMove,startDpsRun,makePlayer,setAutoCast as setCanvasAutoCast,saveRunForResume,resumeRun,pendingRunResume} from './canvas';
import {CurrencyExchangeModal} from './CurrencyExchange';
import MetaTreeModal, {MetaContractsDockButton, MetaExchangeButton, MetaSkinsDockButton, MetaTreeDockButton, PixelShardIcon, PixelSealIcon, PixelEssenceIcon, ShardCounter, consumePendingMetaTree, requestOpenMetaTree} from './MetaTreeModal';
import {AchievementsDockButton, AchievementsModal} from './AchievementsModal';
import AchievementToast from './AchievementToast';
import AugmentPicker from './AugmentPicker';
import GrantNotice from './GrantNotice';
import PauseMenu from './PauseMenu';
import PauseMemo, {isMemoShortcut} from './PauseMemo';
import ReviewModal from './ReviewModal';
import RevivePrompt from './RevivePrompt';
import {CoinCounter, CoinIcon, CoinShower} from './CoinShower';
import {getCoins, subscribeCoins} from './coins';
import {createCodeTracker, formatAmount} from './almighty';
import {LOCAL_UNLOCK_WORD, canUseLocalUnlockMode, localUnlockMode, toggleLocalUnlockMode} from './localUnlockMode';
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
import AccountPanel, {AccountSettingsRow, useAccount} from './AccountPanel';
import sabreSprite from './assets/pixel/sabre.png';
import swordsaintSwordSprite from './assets/pixel/weapons/307-swordsaint-sword.png';
import {SWORDSAINT_SKIN, swordSkinArt} from './swordSkinArt';
import VersionHistory from './VersionHistory';
import PixelCloseIcon from './PixelCloseIcon';
import {dotHealthBands} from './debuffFx';
import {ENEMY_NAMES} from './enemyNames';
const {offerCount,xpForLevel}=require('./gameRules');
const {compileMeta,isDifficultyUnlocked}=require('./metaTree');
const {getWallet, getMetaState, subscribeMeta} = require('./metaStore');
const RUN_CURRENCY_LABELS = [['shards', '결정'], ['seals', '인장'], ['essences', '정수']];
function formatRunShards(run) {
  const wallet = run && run.runWallet;
  if (!wallet) return '';
  const parts = RUN_CURRENCY_LABELS.filter(([key]) => wallet[key] > 0).map(([key, label]) => `${label} +${wallet[key]}`);
  return parts.length ? ` | ${parts.join(' · ')}` : '';
}
// 피해 원인 키는 '적종류:공격' 꼴이다. 적 이름으로 묶고 모르는 원인은 기타로 둔다.
function damageSourceName(key) { return ENEMY_NAMES[String(key).split(':')[0]] || '기타'; }
export function runRecap(run) {
  const recap = run && run.recap;
  if (!recap) return null;
  const byName = {};
  let total = 0;
  Object.keys(recap.takenBySource || {}).forEach(key => {
    const amount = Number(recap.takenBySource[key]) || 0;
    if (amount <= 0) return;
    const name = damageSourceName(key);
    byName[name] = (byName[name] || 0) + amount;
    total += amount;
  });
  const top = Object.keys(byName).sort((a, b) => byName[b] - byName[a]).slice(0, 3)
    .map(name => `${name} ${Math.round(byName[name] / total * 100)}%`);
  const death = !run.quit && recap.deathSource ? damageSourceName(recap.deathSource) : null;
  if (!top.length && !death) return null;
  const parts = [];
  if (death) parts.push(`쓰러뜨린 적: ${death}`);
  if (top.length) parts.push(`받은 피해: ${top.join(' · ')}`);
  return parts.join(' | ');
}
// 판 끝 요약. App 본문의 분기를 줄이려고(rules-of-hooks 경로 수 오탐) 따로 둔다.
// 쓰러뜨린 적과 받은 피해는 줄을 나눠 좁은 화면에서도 읽기 쉽게 한다.
function RunResultSummary({run, shown}) {
  if (!shown || !run) return null;
  const recap = runRecap(run);
  return <>
    <p className="run-summary" role="status">
      Level {run.lv} | {run.xp}XP
      {Number.isFinite(run.survivalSeconds) && ` | ${formatClock(run.survivalSeconds)}`}
      {run.revives > 0 && ` | 부활 ${run.revives}회`}
      {formatRunShards(run)}
    </p>
    {recap && <p className="run-summary run-recap">
      {recap.split(' | ').map(line => <span key={line} className="run-recap-line">{line}</span>)}
    </p>}
  </>;
}
const LOW_SPEC_KEY = 'tourne-sabre-low-spec-mode';
const CURRENCY_DISPLAY_MS = 1500;
const COMBAT_CURRENCIES = [
  {key: 'coins', label: '코인', Icon: CoinIcon},
  {key: 'shards', label: '에메랄드 결정', Icon: PixelShardIcon},
  {key: 'seals', label: '보스 인장', Icon: PixelSealIcon},
  {key: 'essences', label: '초월 정수', Icon: PixelEssenceIcon},
];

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
  // The run-start camera intro plays before the opening pick and the combat HUD appear.
  const intro = !!(hud && hud.intro);
  const augmentOpen = !!(hud && hud.augmentMenuOpen) && !intro;
  const paused = manualPaused || (augmentOpen && !hud.augmentLive);
  const reviveScene = active && !dpsPractice && !!hud?.revivePrompt;
  const showCombatHud = active && hud && !reviveScene && !intro;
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

function CombatCurrencyNotice() {
  const [balances, setBalances] = useState({});
  useEffect(() => {
    const timers = new Map();
    const showBalance = (key, balance) => {
      clearTimeout(timers.get(key));
      setBalances(current => ({...current, [key]: balance}));
      timers.set(key, setTimeout(() => {
        timers.delete(key);
        setBalances(current => ({...current, [key]: null}));
      }, CURRENCY_DISPLAY_MS));
    };
    const unsubscribeMeta = subscribeMeta(() => {}, delta => {
      if (!delta) return;
      const wallet = getWallet();
      for (const {key} of COMBAT_CURRENCIES) {
        if (delta[key] > 0) showBalance(key, wallet[key]);
      }
    });
    const unsubscribeCoins = subscribeCoins(() => {}, () => showBalance('coins', getCoins()));
    return () => {
      unsubscribeMeta();
      unsubscribeCoins();
      timers.forEach(timer => clearTimeout(timer));
    };
  }, []);

  return <div className="combat-currencies" role="status">
    {COMBAT_CURRENCIES.map(({key, label, Icon}) => balances[key] != null &&
      <span className="combat-currency" key={key}>
        <Icon/><span className="visually-hidden">{label} </span>{formatAmount(balances[key])}
      </span>)}
  </div>;
}

// 신기록 배너가 떠 있는 시간(App.css personal-best-banner 애니메이션 길이와 같다).
const PERSONAL_BEST_BANNER_MS = 3200;
const RUN_RESUME_SAVE_MS = 5000;

// App 본문에 분기를 더하면 rules-of-hooks 경로 계산이 넘쳐 오탐이 나므로 표시 조건은 여기서 본다.
function PersonalBestBanner({hudShown, active}) {
  if (!hudShown || !active) return null;
  return <div className="personal-best-banner" role="status">
    <span className="personal-best-kicker">개인 최고 기록 경신</span>
    <strong className="personal-best-title">신기록!</strong>
  </div>;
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
  </div>;
}

export default function App({dpsPractice = false}) {
  const myref = useRef({});
  const [guestNickname, setGuestNickname] = useState(() => dpsPractice ? '' : loadNickname());
  const account = useAccount(!dpsPractice && !localUnlockMode, guestNickname);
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
  const lobbyFocusBeforeWatch = useRef(null);
  const [watchingLobbyBattle, setWatchingLobbyBattle] = useState(false);
  const previousLobbyHeight = useRef(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [entering, setEntering] = useState(false);
  const [achievementPlayerId, setAchievementPlayerId] = useState(null);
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
  const joinRunRef = useRef(null);
  const resumeTried = useRef(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [activeLobbyModal, setActiveLobbyModal] = useState(null);
  const [renderedLobbyModal, setRenderedLobbyModal] = useState(null);
  const [closingLobbyModal, setClosingLobbyModal] = useState(false);
  const lobbyModalStageRef = useRef(null);
  const lobbyModalOriginRef = useRef(null);
  const lobbyModalCloseRef = useRef(null);

  const cancelLobbyModalClose = useCallback(() => {
    const pending = lobbyModalCloseRef.current;
    if (!pending) return;
    lobbyModalCloseRef.current = null;
    clearTimeout(pending.timer);
    pending.animation?.cancel();
  }, []);

  const canAnimateMorph = () => (
    typeof window !== 'undefined'
    && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  const openLobbyModal = useCallback(view => {
    cancelLobbyModalClose();
    const currentPanel = lobbyModalStageRef.current?.firstElementChild;
    const fromRect = renderedLobbyModal && currentPanel
      ? currentPanel.getBoundingClientRect()
      : lobbyCard.current?.getBoundingClientRect();
    lobbyModalOriginRef.current = {
      rect: fromRect || null,
      kind: renderedLobbyModal ? 'switch' : 'lobby',
    };
    setClosingLobbyModal(false);
    setActiveLobbyModal(view);
    setRenderedLobbyModal(view);
  }, [cancelLobbyModalClose, renderedLobbyModal]);

  const closeLobbyModal = useCallback(() => {
    if (!renderedLobbyModal || closingLobbyModal) return;
    cancelLobbyModalClose();
    const panel = lobbyModalStageRef.current?.firstElementChild;
    const toRect = lobbyCard.current?.getBoundingClientRect();
    if (!panel || typeof panel.animate !== 'function' || !canAnimateMorph()
      || !toRect || toRect.width <= 0 || toRect.height <= 0) {
      setActiveLobbyModal(null);
      setRenderedLobbyModal(null);
      setClosingLobbyModal(false);
      return;
    }
    const fromRect = panel.getBoundingClientRect();
    if (fromRect.width <= 0 || fromRect.height <= 0) {
      setActiveLobbyModal(null);
      setRenderedLobbyModal(null);
      setClosingLobbyModal(false);
      return;
    }
    const dx = (toRect.left + toRect.width / 2) - (fromRect.left + fromRect.width / 2);
    const dy = (toRect.top + toRect.height / 2) - (fromRect.top + fromRect.height / 2);
    const sx = toRect.width / fromRect.width;
    const sy = toRect.height / fromRect.height;
    setActiveLobbyModal(null);
    setClosingLobbyModal(true);
    const finish = () => {
      if (!lobbyModalCloseRef.current) return;
      clearTimeout(lobbyModalCloseRef.current.timer);
      lobbyModalCloseRef.current = null;
      setRenderedLobbyModal(null);
      setClosingLobbyModal(false);
    };
    const animation = panel.animate([
      { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.2 },
    ], { duration: 240, easing: 'cubic-bezier(0.32, 0, 0.2, 1)', fill: 'forwards' });
    const timer = setTimeout(finish, 280);
    lobbyModalCloseRef.current = { animation, timer };
    animation.onfinish = finish;
  }, [cancelLobbyModalClose, closingLobbyModal, renderedLobbyModal]);

  const toggleLobbyModal = useCallback(view => {
    if (activeLobbyModal === view) closeLobbyModal();
    else openLobbyModal(view);
  }, [activeLobbyModal, closeLobbyModal, openLobbyModal]);

  useEffect(() => {
    const pending = consumePendingMetaTree();
    if (pending) openLobbyModal(pending);
    const onOpenMeta = e => {
      consumePendingMetaTree();
      openLobbyModal((e && e.detail && e.detail.view) || 'tree');
    };
    const onOpenAch = () => openLobbyModal('achievements');
    window.addEventListener('open-meta-tree', onOpenMeta);
    window.addEventListener('tourne-sabre-open-achievements', onOpenAch);
    return () => {
      window.removeEventListener('open-meta-tree', onOpenMeta);
      window.removeEventListener('tourne-sabre-open-achievements', onOpenAch);
    };
  }, [openLobbyModal]);

  useLayoutEffect(() => {
    if (!renderedLobbyModal || closingLobbyModal) return undefined;
    const origin = lobbyModalOriginRef.current;
    lobbyModalOriginRef.current = null;
    const panel = lobbyModalStageRef.current?.firstElementChild;
    if (!panel || typeof panel.animate !== 'function' || !canAnimateMorph()) return undefined;
    const toRect = panel.getBoundingClientRect();
    const fromRect = origin?.rect;
    if (!fromRect || fromRect.width <= 0 || fromRect.height <= 0 || toRect.width <= 0 || toRect.height <= 0) {
      const fallback = panel.animate([
        { opacity: 0, transform: 'translateY(20px) scale(0.92)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      return () => fallback.cancel();
    }
    const dx = (fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2);
    const dy = (fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2);
    const sx = fromRect.width / toRect.width;
    const sy = fromRect.height / toRect.height;
    const sameBox = origin.kind === 'switch'
      && Math.abs(dx) < 2 && Math.abs(dy) < 2
      && Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02;
    const animation = sameBox
      ? panel.animate([
          { transform: 'scale(0.975)', opacity: 0.45 },
          { transform: 'scale(1)', opacity: 1 },
        ], { duration: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
      : panel.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: origin.kind === 'lobby' ? 0.65 : 0.8 },
          { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 },
        ], { duration: origin.kind === 'lobby' ? 280 : 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    return () => animation.cancel();
  }, [renderedLobbyModal, closingLobbyModal]);

  const [exchangeOpen, setExchangeOpen] = useState(false);
  const [exchangeRendered, setExchangeRendered] = useState(false);
  const [exchangeClosing, setExchangeClosing] = useState(false);
  const exchangeWindowRef = useRef(null);
  const exchangeOriginRectRef = useRef(null);
  const exchangeCloseRef = useRef(null);

  const cancelExchangeClose = useCallback(() => {
    const pending = exchangeCloseRef.current;
    if (!pending) return;
    exchangeCloseRef.current = null;
    clearTimeout(pending.timer);
    pending.animation?.cancel();
  }, []);

  const openExchange = useCallback(() => {
    cancelExchangeClose();
    exchangeOriginRectRef.current = lobbyCard.current?.getBoundingClientRect() || null;
    setExchangeClosing(false);
    setExchangeOpen(true);
    setExchangeRendered(true);
  }, [cancelExchangeClose]);

  const closeExchange = useCallback(() => {
    if (!exchangeRendered || exchangeClosing) return;
    cancelExchangeClose();
    const panel = exchangeWindowRef.current;
    const toRect = lobbyCard.current?.getBoundingClientRect();
    if (!panel || typeof panel.animate !== 'function' || !canAnimateMorph()
      || !toRect || toRect.width <= 0 || toRect.height <= 0) {
      setExchangeOpen(false);
      setExchangeRendered(false);
      setExchangeClosing(false);
      return;
    }
    const fromRect = panel.getBoundingClientRect();
    if (fromRect.width <= 0 || fromRect.height <= 0) {
      setExchangeOpen(false);
      setExchangeRendered(false);
      setExchangeClosing(false);
      return;
    }
    const dx = (toRect.left + toRect.width / 2) - (fromRect.left + fromRect.width / 2);
    const dy = (toRect.top + toRect.height / 2) - (fromRect.top + fromRect.height / 2);
    const sx = toRect.width / fromRect.width;
    const sy = toRect.height / fromRect.height;
    setExchangeOpen(false);
    setExchangeClosing(true);
    const finish = () => {
      if (!exchangeCloseRef.current) return;
      clearTimeout(exchangeCloseRef.current.timer);
      exchangeCloseRef.current = null;
      setExchangeRendered(false);
      setExchangeClosing(false);
    };
    const animation = panel.animate([
      { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.2 },
    ], { duration: 240, easing: 'cubic-bezier(0.32, 0, 0.2, 1)', fill: 'forwards' });
    const timer = setTimeout(finish, 280);
    exchangeCloseRef.current = { animation, timer };
    animation.onfinish = finish;
  }, [cancelExchangeClose, exchangeClosing, exchangeRendered]);

  useLayoutEffect(() => {
    if (!exchangeRendered || exchangeClosing) return undefined;
    const fromRect = exchangeOriginRectRef.current;
    exchangeOriginRectRef.current = null;
    const panel = exchangeWindowRef.current;
    if (!panel || typeof panel.animate !== 'function' || !canAnimateMorph()) return undefined;
    const toRect = panel.getBoundingClientRect();
    if (!fromRect || fromRect.width <= 0 || fromRect.height <= 0 || toRect.width <= 0 || toRect.height <= 0) {
      const fallback = panel.animate([
        { opacity: 0, transform: 'translateY(20px) scale(0.92)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      return () => fallback.cancel();
    }
    const dx = (fromRect.left + fromRect.width / 2) - (toRect.left + toRect.width / 2);
    const dy = (fromRect.top + fromRect.height / 2) - (toRect.top + toRect.height / 2);
    const sx = fromRect.width / toRect.width;
    const sy = fromRect.height / toRect.height;
    const animation = panel.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.65 },
      { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1 },
    ], { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    return () => animation.cancel();
  }, [exchangeRendered, exchangeClosing]);

  useEffect(() => () => {
    cancelLobbyModalClose();
    cancelExchangeClose();
  }, [cancelLobbyModalClose, cancelExchangeClose]);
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

  const spellAuto = [autoCast.KeyD, autoCast.KeyF, autoCast.KeyS, autoCast.KeyA].some(Boolean);
  const setSpellAuto = useCallback(enabled => {
    const next = {...autoCast, KeyD: enabled, KeyF: enabled, KeyS: enabled, KeyA: enabled};
    setAutoCastState(next);
    saveAutoCast(next);
    if (typeof setCanvasAutoCast === 'function') setCanvasAutoCast(next);
  }, [autoCast]);

  const onStatus = useCallback((next, online, error) => {
    if (next && !localUnlockMode && !dpsPractice && !next.tutorialRun && !next.dps && next.mode !== 'pvp') {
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
    const timeout = window.setTimeout(() => setRecordNotice(false), PERSONAL_BEST_BANNER_MS);
    return () => window.clearTimeout(timeout);
  }, [recordNotice]);
  myref.current.appearThis = (result) => {
    setLastRun(result.dps ? saveDpsLog(result) : result);
    setActive(false);
    setRunTutorial(false);
    setPauseMenuOpen(false);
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
  // Origin star blessings are revealed once at run start, then only listed in the pause menu.
  const [originSeen, setOriginSeen] = useState(false);
  useEffect(() => { if (!hud) setOriginSeen(false); }, [hud]);
  const originShown = !!active && !!hud && !originSeen && !hud.intro && (hud.originBlessings || []).length > 0;
  const grantShown = originShown || shouldShowGrant(active, hud, grantSeen, grantAt);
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
    const screen = !active
      ? (reviewOpen ? 'review' : (exchangeOpen ? 'exchange' : activeLobbyModal) || (settingsOpen ? 'settings' : 'lobby'))
      : (reviveScene ? 'revive'
        : tutorialComplete ? 'tutorial-complete'
        : dpsReady ? 'dps-ready'
        : grantShown ? 'grant'
        : augmentOpen ? 'augment'
        : (fromPause || pauseMenuOpen) ? 'pause'
        : hud?.intro ? 'intro'
        : 'play');
    const context = {screen, screenshot: captureScreenshot() || undefined};
    if (active && augmentOpen && hud?.augmentOffer) context.offer = hud.augmentOffer.options;
    const pausesRun = Boolean(active && hud && !augmentOpen && !fromPause && !pauseMenuOpen && !reviveScene && !tutorialComplete && !dpsReady && !grantShown && !hud.intro && !hud.manualPaused);
    setMemo({listen, pausesRun, context});
    if (pausesRun) setManualPause(true);
  }, [active, reviewOpen, exchangeOpen, activeLobbyModal, settingsOpen, reviveScene, tutorialComplete, dpsReady, grantShown, augmentOpen, pauseMenuOpen, hud]);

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
    if (tutorialComplete && !localUnlockMode) rememberTutorial(myref.current.recordAccountId);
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
        if (pauseDisabled || hud.intro) return;
        e.preventDefault();
        openPauseMenu();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, hud, menuBlocked, pauseDisabled, openPauseMenu]);

  // 다른 앱·탭으로 넘어가면(휴대폰 알림·전화 포함) 판을 일시정지 화면으로 멈춘다.
  useEffect(() => {
    if (!active || !hud || menuBlocked) return;
    const onHidden = () => {
      if (document.visibilityState !== 'hidden' || pauseDisabled || hud.intro) return;
      saveRunForResume();
      openPauseMenu();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [active, hud, menuBlocked, pauseDisabled, openPauseMenu]);

  // 휴대폰이 페이지를 버려도 이어 하게 판을 몇 초마다, 그리고 화면을 떠날 때 적어 둔다.
  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(saveRunForResume, RUN_RESUME_SAVE_MS);
    window.addEventListener('pagehide', saveRunForResume);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', saveRunForResume);
    };
  }, [active]);

  // 적어 둔 판이 있으면 로비 대신 그 판을 일시정지 화면으로 다시 연다.
  useEffect(() => {
    if (!connected || active || dpsPractice || resumeTried.current) return;
    resumeTried.current = true;
    if (!pendingRunResume()) return;
    resumeRun().then(id => {
      if (!id) return;
      joinRunRef.current(id, false);
      setPauseMenuOpen(true);
    }).catch(() => {});
  }, [connected, active, dpsPractice]);

  useEffect(() => {
    if (!FEEDBACK_ENABLED || memo) return;
    const onKeyDown = e => {
      if (e.defaultPrevented || e.repeat || !isMemoShortcut(e)) return;
      e.preventDefault();
      openMemo(true, pauseMenuOpen);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [memo, openMemo, pauseMenuOpen]);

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

  useEffect(() => {
    if (active || dpsPractice || entering || settingsOpen || activeLobbyModal || exchangeOpen || reviewOpen || memo) return;
    const onKeyDown = event => {
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (event.key !== 'Escape' && event.code !== 'Escape') return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      if (!watchingLobbyBattle) lobbyFocusBeforeWatch.current = document.activeElement;
      setWatchingLobbyBattle(!watchingLobbyBattle);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, dpsPractice, entering, settingsOpen, activeLobbyModal, exchangeOpen, reviewOpen, memo, watchingLobbyBattle]);

  useLayoutEffect(() => {
    if (watchingLobbyBattle) return;
    lobbyFocusBeforeWatch.current?.focus({preventScroll: true});
    lobbyFocusBeforeWatch.current = null;
  }, [watchingLobbyBattle]);

  useEffect(() => {
    if (active) return undefined;
    const pressLocalUnlock = canUseLocalUnlockMode && !dpsPractice ? createCodeTracker(LOCAL_UNLOCK_WORD) : null;
    const onKey = event => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (pressLocalUnlock?.(event.key)) {
        toggleLocalUnlockMode();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, dpsPractice]);

  const joinRun = (playerId, requestedTutorial) => {
    setAchievementPlayerId(requestedTutorial ? null : playerId);
    myref.current.recordAccountId = account.id;
    recordAttempt.current = null;
    setRecordNotice(false);
    setDismissed([]);
    setRunTutorial(!!requestedTutorial);
    setTutorialError('');
    setActive(true);
    setEntering(false);
    setLastRun(null);
    setScoreboardOpen(false);
  };
  joinRunRef.current = joinRun;
  const joinDps = async (settings, draft) => {
    await makePlayer('DPS','normal',false,settings,draft);
    joinRun(null,false);
  };

  const emblemSword = meta.equippedSkin === SWORDSAINT_SKIN
    ? swordsaintSwordSprite
    : swordSkinArt[meta.equippedSkin]?.url || sabreSprite;
  const emblem = <span ref={lobbyEmblem} className="lobby-emblem" aria-hidden="true">
    <img className="pixel-sprite" src={emblemSword} alt=""/>
    <img className="pixel-sprite" src={emblemSword} alt=""/>
  </span>;

  const tutorialInPicker = tutorialStep === 'pick';
  const tutorial = tutorialStep && !menuBlocked && !grantShown && !hud?.intro
    ? <ControlsTutorial step={tutorialStep} picks={hud.augments?.length || 0} cast={hud.tutorialCast} carouselCasts={hud.tutorialCarouselCasts} emberPending={hud.tutorialEmberPending} result={hud.tutorialResult}
        confirmPending={hud.tutorialConfirm} onConfirm={confirmTutorial}
        touch={touchMode} touchMoveMode={touchMoveMode} spellAuto={!!autoCast.KeyD}
        requiredPick={hud.augmentOffer?.requiredPick ?? hud.augmentOffer?.options?.[0]}/>
    : null;
  const arenaTutorial = !tutorialInPicker && !controlsPaused && !augmentOpen ? tutorial : null;
  const highlightExperience = !!arenaTutorial && tutorialStep === 'pickup' && hud.tutorialConfirm;
  const showResults = Boolean(lastRun && !entering);
  const guestScoreDifficulty = !account.id && showResults && lastRun.scoreEligible && lastRun.recordAccountId == null
    ? lastRun.difficulty : null;

  return <main className={`game-shell${touchMode ? ' touch-ui' : ''}${highlightExperience ? ' tutorial-experience-active' : ''}`}>
    <Canvas myref={myref} onStatus={onStatus} lowSpec={lowSpec}/>
    {!active && dpsPractice && <DpsLobby result={lastRun} connected={connected} transportError={transportError} onJoin={joinDps}/>}
    {!active && !dpsPractice && <>
    <div className="lobby-ui" inert={watchingLobbyBattle ? '' : undefined}>
    <div className={`lobby-layer${showResults ? ' lobby-layer-results' : ''}`}><div className={`lobby-columns${scoreboardOpen ? ' lobby-columns-open' : ''}`} data-lobby-difficulty={difficulty}><section ref={lobbyCard} className={`lobby-card${settingsOpen ? ' lobby-card-settings' : ''}${activeLobbyModal || exchangeOpen ? ' lobby-card-morphed' : closingLobbyModal || exchangeClosing ? ' lobby-card-returning' : ''}`} aria-label={settingsOpen ? '설정' : showResults ? 'Reign Ended' : 'Tourne Sabre'}>
      {(account.coinsReady || localUnlockMode) && <div className="lobby-currencies" role="group" aria-label="보유 재화">
        <CoinCounter/>
        <ShardCounter/>
        <MetaExchangeButton onSelect={openExchange}/>
      </div>}
      {!settingsOpen && <>
        {showResults ? <>{emblem}<h1 id="lobby-title">Reign Ended</h1></> : (
          <h1 id="lobby-title" className="lobby-wordmark" aria-label="TOURNE SABRE">{emblem}<span>TOURNE SABRE</span></h1>
        )}
        <RunResultSummary run={lastRun} shown={showResults}/>
        {guestScoreDifficulty && account.canSignIn && <div className="run-score-save">
          <span>다른 기기에서도 최고 점수를 확인하세요.</span>
          <button type="button" className="mode-switch-btn" aria-haspopup="dialog"
            onClick={() => openAccountMenu.current?.()}>Google로 기록 저장</button>
        </div>}
        {!connected && transportError && <p role="alert">로컬 게임을 시작할 수 없습니다: {transportError}</p>}
        {localUnlockMode && <p className="mode-badge">로컬 전체 해금 · 기록 미반영</p>}
        <DifficultySelector difficulty={difficulty} unlockedDifficulties={meta.unlockedDifficulties} onChange={setDifficulty}/>
      </>}
      <Textbox nickname={nickname} disabled={!connected} difficulty={difficulty} emblemRef={lobbyEmblem} firstTutorial={!tutorialCompleted && !localUnlockMode} onJoin={joinRun} onEnteringChange={setEntering}
        renderSettings={settingsOpen ? tutorialAction => <SettingsMenu key={account.id} onBack={() => changeLobbyView(false)}
          recommendations={recommendations} onDismissRecommendation={dismissRecommendation}
          lowSpec={lowSpec} onLowSpecChange={setLowSpec} controlMode={touchMode ? 'touch' : 'keyboard'} onControlModeChange={setControlMode}
          touchMoveMode={touchMoveMode} onTouchMoveModeChange={setTouchMoveMode} spellAuto={spellAuto} onSpellAutoChange={setSpellAuto}
          nickname={nickname} onNicknameChange={changeNickname} nicknameSaved={!account.id || account.nickname !== null}
          savingNickname={account.savingNickname} nicknameSaveFailed={account.nicknameSaveFailed}
          tutorialAction={tutorialAction?.(() => changeLobbyView(false, false))}
          accountId={account.id}
          accountSection={account.id ? <AccountSettingsRow account={account}/> : null}/> : undefined}/>
    </section>
    <div className="lobby-dock-row">
      <div className="lobby-dock lobby-dock-tree" role="group" aria-label="성장">
        <MetaTreeDockButton active={activeLobbyModal === 'tree'} onSelect={toggleLobbyModal}/><MetaContractsDockButton active={activeLobbyModal === 'contracts'} onSelect={toggleLobbyModal}/><MetaSkinsDockButton active={activeLobbyModal === 'skins'} onSelect={toggleLobbyModal}/><AchievementsDockButton active={activeLobbyModal === 'achievements'} onSelect={toggleLobbyModal}/>
      </div>
    </div>
    <nav className="lobby-dock lobby-side-dock" aria-label="메인 메뉴">
      <SettingsButton expanded={settingsOpen} onClick={() => changeLobbyView(!settingsOpen)}/>
      {!account.id && <AccountPanel account={account} openRef={openAccountMenu} guestScoreDifficulty={guestScoreDifficulty}/>}
      <a className="lobby-dock-button" href={`${window.location.pathname}?lab`}><PixelBook/><span>도감</span></a>
      <button type="button" className="lobby-dock-button" onClick={() => setReviewOpen(true)}><PixelReview/><span>리뷰 남기기</span></button>
      <button type="button" className="lobby-dock-button lobby-scoreboard-button"
        aria-expanded={scoreboardOpen} aria-controls="lobby-scoreboard"
        title={scoreboardOpen ? '순위표 접기' : '순위표 펼치기'}
        onClick={() => setScoreboardOpen(open => !open)}>
        <PixelLeaderboard className="scoreboard-handle-leaderboard"/><span>순위표</span>
      </button>
    </nav>
    <div className={`scoreboard-drawer${scoreboardOpen ? ' scoreboard-drawer-open' : ''}`} aria-hidden={!scoreboardOpen}>
      <Scoreboard id="lobby-scoreboard" accountId={account.id} nickname={nickname} difficulty={difficulty} lastRun={localUnlockMode ? null : lastRun}/>
    </div>
    </div></div>
    <VersionHistory/>
    </div>
    <button type="button" className="lobby-watch-close"
      disabled={!watchingLobbyBattle} aria-label="메인 화면으로 돌아가기" onClick={() => setWatchingLobbyBattle(false)}>
      <PixelCloseIcon size={20}/>
    </button>
    </>}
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
      {!hud.dps && !hud.tutorialRun && <CombatCurrencyNotice/>}
    </div>}

    {showCombatHud && touchMode && <TouchControls skills={hud.skills} augments={hud.augments} autoCast={autoCast} paused={controlsPaused} movePaused={controlsPaused} moveMode={touchMoveMode} onMove={onJoystickMove} onActivate={activateSkill} highlightCooldown={highlightCooldown}/>}
    {showCombatHud && <div className="combat-hud">
      {!touchMode && <SkillBar skills={hud.skills} augments={hud.augments} bonusSkills={hud.bonusSkills} autoCast={autoCast} paused={controlsPaused} onActivate={activateSkill} highlightCooldown={highlightCooldown} spellCap={hud.baseSpellCap} skillUpgradeMax={hud.skillUpgradeMax}/>}
      <AugmentHud augments={hud.augments}/>
      <section className="experience-dock" aria-label="체력 및 경험치 상태">
        {touchMode && hud.threat && <ThreatHud threat={hud.threat} touch/>}
        <CombatVitals hud={hud} level={level} xpFloor={xpFloor} xpNext={xpNext} xpProgress={xpProgress} recordNotice={recordNotice}/>
      </section>
    </div>}
    <PersonalBestBanner hudShown={showCombatHud} active={recordNotice}/>
    {!reviveScene && grantShown && <GrantNotice grant={hud.lastAugmentGrant || {}} blessings={originShown ? hud.originBlessings : []} owned={hud.augments||[]} augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} onDismiss={()=>originShown ? setOriginSeen(true) : setGrantSeen(grantAt)}/>}
    {showCombatHud && augmentOpen && !grantShown && <AugmentPicker hud={hud} touchMode={touchMode} onChoose={chooseAugment} onReroll={rerollAugment} onChooseSynergyFocus={chooseSynergyFocus} onClose={()=>setAugmentMenu(false)}
      tutorialGuide={tutorialInPicker ? tutorial : null} onCancelDraft={dpsPractice?quitGame:undefined}/>}
    {tutorialComplete && <TutorialComplete onChoose={chooseAfterTutorial} onOpenMetaTree={() => { requestOpenMetaTree(); chooseAfterTutorial(true); }} busy={tutorialBusy} error={tutorialError}/>}
    {showCombatHud && pauseMenuOpen && (
      <PauseMenu augments={hud.augments||[]} originBlessings={hud.originBlessings||[]} onResume={closePauseMenu} onQuit={quitGame} onOpenMemo={FEEDBACK_ENABLED?openPauseMemo:undefined} memoOpen={!!memo}
        modeBadge={hud.tutorialRun || localUnlockMode ? <span className="mode-badge">기록 미반영</span> :
          !hud.dps && DIFFICULTY_LABELS[hud.difficulty] &&
          <span className="mode-badge" data-difficulty={hud.difficulty}>{DIFFICULTY_LABELS[hud.difficulty]} 모드</span>}
        augmentProgress={hud.augmentProgress} lostAugments={hud.lostAugments} pendingAugments={pending} onChooseAugment={openPauseAugments}
        skills={hud.skills||[]} level={hud.lv||1} difficulty={hud.difficulty} skillUpgradeMax={hud.skillUpgradeMax||undefined}
        lowSpec={lowSpec} onLowSpecChange={setLowSpec} lowSpecRecommended={Boolean(hud.slowFrames && !lowSpec && !dismissed.includes('lowSpec'))}
        onDismissLowSpecRecommendation={() => dismissRecommendation('lowSpec')}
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
    {FEEDBACK_ENABLED && memo && (
      <PauseMemo augments={(active && hud?.augments) || []} context={memo.context} onSave={sendPlaytestMemo} onClose={closeMemo}/>
    )}
    <AchievementToast playerId={dpsPractice ? null : achievementPlayerId} lowSpec={lowSpec}/>
    {exchangeRendered && <CurrencyExchangeModal onClose={closeExchange} closing={exchangeClosing} windowRef={exchangeWindowRef}/>}
    {renderedLobbyModal && (
        <div className={`lobby-modal-shell${closingLobbyModal ? ' is-closing' : ''}`} onClick={closingLobbyModal ? undefined : closeLobbyModal}>
          <div className="lobby-modal-backdrop" aria-hidden="true"/>
          <div ref={lobbyModalStageRef} className="lobby-modal-stage">
            {renderedLobbyModal === 'achievements' ? (
              <AchievementsModal key="achievements" open onClose={closeLobbyModal} embedded/>
            ) : (
              <MetaTreeModal key={renderedLobbyModal} view={renderedLobbyModal} onClose={closeLobbyModal} embedded/>
            )}
          </div>
          <div className="lobby-dock lobby-dock-tree lobby-modal-dock" role="group" aria-label="성장" onClick={e => e.stopPropagation()}>
            <MetaTreeDockButton active={activeLobbyModal === 'tree'} onSelect={toggleLobbyModal}/>
            <MetaContractsDockButton active={activeLobbyModal === 'contracts'} onSelect={toggleLobbyModal}/>
            <MetaSkinsDockButton active={activeLobbyModal === 'skins'} onSelect={toggleLobbyModal}/>
            <AchievementsDockButton active={activeLobbyModal === 'achievements'} onSelect={toggleLobbyModal}/>
          </div>
        </div>
      )}
  </main>;
}
