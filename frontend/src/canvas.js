import {createIntroLens} from './introLens';
import {useRef, useEffect} from 'react';
import {Player} from './object';
import draw, {resetEffects, addEffect, resumeEffects, drawReviveIris, DEATH_ANIM_MS, arenaZoom} from './mapdraw';
import {resetRouletteUi, brakeDoomRoulette, isDoomRoulettePaused} from './rouletteOverlay';
import {lobbyBotMove, lobbyStartPoint, holdLobbyHero} from './lobbyBot';
import {map} from './map';
import frameUpdate, {LEVEL_UP_MENU_DELAY,TUTORIAL_CONFIRM_DELAY_MS,tutorialLessonReady} from './frameUpdater';
import {soloTransport} from './soloTransport';
import {bindGameInput} from './input';
import {createSkills, activate, skillSnapshot, nextAutoCastCodes, setSkillPause, resetChosenCooldowns} from './skills';
import {reloadIfUpdated} from './updates';
import {localUnlockMode} from './localUnlockMode';
import augmentProgress from './augmentProgress';
import buildBuffBar from './buffBarState';
import {getCoins, spendCoins, addCoins, startRunCoinTally, takeRunCoinTally} from './coins';
const {offerCount,LEARN_PREFIX,SKILLS,SPELLS,RETIRED,stats:rulesStats,normalizeDifficulty,xpForLevel,META}=require('./gameRules');
const {getMetaState}=require('./metaStore');
const DEATH_HOLD_MS = DEATH_ANIM_MS + 150;
const DEATH_FADE_MS = 650;

const socket = soloTransport;
map.attachSocket(socket);
let player = null;
let runStartedAt;
// 로비 배경 영웅: 실제 런과 같은 Worker·frameUpdate로 싸우는 자동 조종 플레이어.
// 기록·재화·업적에는 남지 않으며(lobby 표시), 런이 시작되면 먼저 내보낸다.
const LOBBY_CAMERA = {x: 0, y: 0};
const LOBBY_RETRY_MS = 1800;
const LOBBY_SKILLS = 6;
const LOBBY_SPELLS = 3;
const LOBBY_AUTO_CAST = new Proxy({}, {get: () => true});
function pickRandom(list, count) {
  const pool = list.slice(), picked = [];
  while (pool.length && picked.length < count) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}
let lobbyBot = null;
let lobbyJoining = false;
let lobbyBlocked = false;
let lobbyRetryAt = 0;
let lobbyFallen = null;
function dismissLobbyBot() {
  lobbyBlocked = true;
  lobbyFallen = null;
  if (lobbyBot) {
    map.kill(lobbyBot, 'quit');
    lobbyBot = null;
  }
}
// Run-start camera: the arena's own pixels start bent by a fisheye bulge, then the lens
// flattens while the camera closes in on the hero. The lobby can hold the intro at its first
// frame until its own lens exit has finished (holdIntro / releaseIntro).
const INTRO_MS = 1300;
const INTRO_WIDE_ZOOM = .6;
const INTRO_BULGE = .7;
let introStartedAt = 0;
let introHeld = false;
let holdNextIntro = false;
function introProgress(now) {
  if (!introStartedAt) return 1;
  if (introHeld) return 0;
  return Math.min(1, Math.max(0, (now - introStartedAt) / INTRO_MS));
}
export function holdIntro() {
  holdNextIntro = true;
}
export function releaseIntro() {
  holdNextIntro = false;
  if (!introHeld) return;
  introHeld = false;
  introStartedAt = performance.now();
}
const joystickMove = {x: 0, y: 0};
let autoCast = {};
let lastAutoCastAt = {};
let quitRequested = false;
const reportedFrameErrors = new Set();
function reportFrameError(err) {
  const message = String((err && err.message) || err);
  if (reportedFrameErrors.has(message) || reportedFrameErrors.size >= 5) return;
  reportedFrameErrors.add(message);
  console.error('Frame failed:', err);
  map.reportClientError(player, {
    message, stack: String((err && err.stack) || '').slice(0, 1500),
    threat: map.threat && map.threat.level, lv: player && player.lv,
    ua: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  });
}
// Pause menu "게임 종료": end the run on the next frame and go back to the lobby.
export function quitRun() {
  if (player) quitRequested = true;
}
// Coin revive: the cost doubles with every revive in the same run (1, 2, 4, ...).
export function reviveCost(fallen) {
  return 2 ** Math.min(30, (fallen && fallen.revivesUsed) || 0);
}
export async function reviveRun() {
  const current = player;
  if (!current || !current.revivePrompt || current.reviveBusy) return;
  const cost = current.revivePrompt.cost;
  if (!spendCoins(cost)) { current.reviveDeclined = true; current.revivePrompt = null; return; }
  current.reviveBusy = true;
  try {
    await map.revive(current);
  } catch (err) {
    // The engine could not revive: give the coins back and let the run end.
    addCoins(cost);
    current.reviveBusy = false;
    current.revivePrompt = null;
    current.reviveDeclined = true;
    return;
  }
  current.reviveBusy = false;
  current.revivesUsed = (current.revivesUsed || 0) + 1;
  current.revivePrompt = null;
  if (player !== current) return;
  current.manualPaused = false;
  setSkillPause(current, !!current.augmentMenuOpen, performance.now());
  map.requestSync();
}
export function declineRevive() {
  if (player && player.revivePrompt && !player.reviveBusy) {
    player.revivePrompt = null;
    player.reviveDeclined = true;
  }
}
export function setAutoCast(next = {}) {
  autoCast = next && typeof next === 'object' ? {...next} : {};
}
export function setJoystickMove(x = 0, y = 0) {
  joystickMove.x = Number.isFinite(x) ? x : 0;
  joystickMove.y = Number.isFinite(y) ? y : 0;
}
const makePlayer = async (name, difficulty='normal', tutorial=false, dps=null, dpsDraft='manual') => {
  dismissLobbyBot();
  try {
    return await joinRun(name, difficulty, tutorial, dps, dpsDraft);
  } catch (err) {
    if (!player) lobbyBlocked = false;
    throw err;
  }
};
const joinRun = async (name, difficulty, tutorial, dps, dpsDraft, resume = null) => {
  const next = new Player(name);
  next.loadout = [];
  next.spells = [];
  next.skills = createSkills();
  next.difficulty = normalizeDifficulty(difficulty);
  next.tutorial = tutorial;
  next.tutorialDeaths = 0;
  if (tutorial) {
    next.tutorialPhase = 'greeting';
    next.tutorialConfirm = {text: null, nextPhase: 'about'};
  }
  // 성흔(강철 체격 등) 보너스를 포함해야 서버가 최대 체력으로 시작시킨다.
  const startMeta = META.compileMeta(getMetaState(), !tutorial && !(dps && dps.disableMeta), difficulty);
  next.hpmax = next.hp = rulesStats(1, [], next.difficulty, false, startMeta).hpmax;
  next.augmentMenuOpen=!!dps;
  next.manualPaused=!!resume;
  // The arena holds still (server included) until the run-start lens intro has played.
  next.introPaused = !dps && !resume;
  if (resume) {
    const savedPlayer = (resume.snapshot && resume.snapshot.player) || {};
    const savedPosition = savedPlayer.pos ?? savedPlayer;
    if (Number.isFinite(Number(savedPlayer.xp))) next.xp = Math.max(0, Number(savedPlayer.xp));
    if (Number.isFinite(Number(savedPlayer.lv))) next.lv = Math.max(1, Number(savedPlayer.lv));
    if (Number.isFinite(Number(savedPosition.x)) && Number.isFinite(Number(savedPosition.y))) {
      next.pos.x = Number(savedPosition.x);
      next.pos.y = Number(savedPosition.y);
    }
    next.revivesUsed = resume.revivesUsed || 0;
  }
  await map.addPlayer(next,dps,dpsDraft,resume&&resume.snapshot);
  setJoystickMove(0, 0);
  lastAutoCastAt = {};
  map.reset();
  map.onBlast=blast=>addEffect(blast.kind==='pop'?'balloonPop':'bomb',blast,'');
  const startedNow = performance.now();
  runStartedAt = startedNow - (resume ? Math.max(0, Number(resume.survivalMs) || 0) : 0);
  startRunCoinTally();
  introStartedAt = dps || resume ? 0 : startedNow;
  introHeld = holdNextIntro && !dps && !resume;
  holdNextIntro = false;
  player = next;
  // PvE starts with a skill pick (four cards, like an augment offer).
  if (dps) {
    next.augmentMenuOpen=next.dps.phase==='draft';
    next.manualPaused=!next.augmentMenuOpen;
    setSkillPause(next,true,performance.now());
  } else if (!tutorial && next.augmentOffer) {
    next.augmentMenuAt=0;
    next.augmentMenuOpen=true;
    setSkillPause(next,true,performance.now());
  } else if (!tutorial && !next.loadout.length) next.augmentMenuAt=performance.now()+400;
  if (resume) setSkillPause(next,true,performance.now());
  map.setActivePlayer(player);
  resetEffects();
  resetRouletteUi();
  return next.id;
};

// 휴대폰이 앱 전환 중에 페이지를 버리면 판이 사라진다. 판을 짧게 적어 두었다가 다시 열 때 이어 간다.
const RESUME_KEY = 'arcblade-run-resume';
const RESUME_MAX_AGE_MS = 30 * 60 * 1000;
let resumeSaving = false;
export function clearRunResume() {
  try { window.localStorage.removeItem(RESUME_KEY); } catch (err) { /* storage may be blocked */ }
}
export function pendingRunResume() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(RESUME_KEY) || 'null');
    if (saved && saved.snapshot && Date.now() - saved.savedAt <= RESUME_MAX_AGE_MS) return saved;
  } catch (err) { /* unreadable save */ }
  clearRunResume();
  return null;
}
export async function saveRunForResume() {
  const current = player;
  if (resumeSaving || !current || current.dps || current.tutorial || current.dead() || quitRequested) return;
  resumeSaving = true;
  try {
    const snapshot = await map.runSnapshot();
    if (!snapshot || player !== current) return;
    window.localStorage.setItem(RESUME_KEY, JSON.stringify({savedAt: Date.now(), snapshot, survivalMs: performance.now() - runStartedAt, revivesUsed: current.revivesUsed || 0}));
  } catch (err) { /* a lost save only loses the resume */ }
  finally { resumeSaving = false; }
}
export async function resumeRun() {
  const saved = pendingRunResume();
  if (!saved) return null;
  clearRunResume();
  dismissLobbyBot();
  const p = saved.snapshot.player || {};
  const id = await joinRun(p.name || '', p.difficulty, false, null, 'manual', saved);
  saveRunForResume();
  return id;
}
export function activateSkill(code) {
  if (!player || player.tutorialConfirm) return;
  castAs(player, code);
}
// 스킬·주문 시전과 그 연출. 로비 배경 영웅도 같은 경로로 시전한다.
function castAs(player, code) {
  const from={x:player.pos.x,y:player.pos.y};
  const cast=activate(player, code, performance.now());
  if(cast!=='ignite')noteTutorialCast(player,cast);
  const spellName=SPELLS.find(spell=>spell.id===cast)?.name;
  if (cast==='blink') {addEffect('blink',from,'');addEffect('blink',player.pos,'');}
  if (cast==='ghost') addEffect('ghost',player.pos,spellName);
  if (cast==='slam'&&player.mode==='pvp') addEffect('slam',{...from,r:192*((player.augments||[]).includes('wideSlam')?1.2:1)},'');
  if (cast==='turret') addEffect('turret',from,'');
  if (cast==='ignite') addEffect('ignite',player.pos,spellName);
  if (cast==='exhaust') addEffect('exhaust',player.pos,spellName);
  // Spells whose effect the server owns.
  if (['heal','barrier','ignite','exhaust'].includes(cast)) {
    const current=player,before=current.hp;
    map.castSpell(current,cast).then(()=>{
      if (cast==='heal') addEffect('heal',{...current.pos,id:current.id},spellName);void before;
      if (cast==='barrier') addEffect('shield',current.pos,spellName);
      if (cast==='ignite') noteTutorialCast(current,cast);
    }).catch(err=>{if(current!==lobbyBot)console.warn('Spell:',err.message);});
  }
}
const TUTORIAL_CASTS=[null,'thrust','reverse','ignite','reverse','reverse'];
function noteTutorialCast(current,cast){
  if(!cast||!current.tutorial||current.tutorialFinished)return;
  const step=current.augments.length;
  // The knight wraps up the tutorial 5 s after the second merry-go-round.
  if(step===5&&cast==='reverse'&&current.tutorialPhase==='carousel'&&(current.tutorialCarouselCasts||0)<2){
    const castNow=performance.now();
    current.tutorialCarouselCasts=(current.tutorialCarouselCasts||0)+1;
    current.tutorialCarouselEvents=[...(current.tutorialCarouselEvents||[]),castNow];
    if(current.tutorialCarouselCasts===2)current.tutorialCarouselAt=castNow;
  }
  if(TUTORIAL_CASTS[step]===cast&&current.tutorialCast?.step!==step){
    const now=performance.now();
    current.tutorialCast={step,at:now};
    if(step===3){
      // The ember field burns for 3 s; move on once it has burned out.
      current.tutorialEmberAt=now+3000;
    }
  }
}

export function confirmTutorial(){
  if(!player?.tutorialConfirm)return;
  const {nextPhase}=player.tutorialConfirm;
  player.tutorialConfirm=null;
  player.tutorialPhase=nextPhase;
  // The opening greeting runs over two confirmed lines before movement starts.
  if(nextPhase==='about')player.tutorialConfirm={text:null,nextPhase:'move'};
  if(nextPhase==='basic')player.tutorialTarget=null;
  map.requestSync();
}

export async function finishTutorial(restart){
  const current=player;
  if(!current?.tutorialComplete)return;
  if(restart){
    await makePlayer(current.name,current.difficulty);
    await map.kill(current,'quit');
  }else{
    await map.finishTutorial(current);
    current.tutorialComplete=false;
    setManualPause(false);
  }
}
const lobbyAutoCastAt = {};
export function runAutoCast(now = performance.now(), targetPlayer = player, castFn = activateSkill, mapAuto = autoCast) {
  if (!targetPlayer) return [];
  const learningIgnite = targetPlayer.tutorialPhase === 'ignite' || targetPlayer.tutorialPhase === 'igniteSpread';
  const enemyInReach = !learningIgnite || map.enemyList.some(enemy => enemy.hp>0
    && Math.hypot(enemy.x-targetPlayer.pos.x,enemy.y-targetPlayer.pos.y)<140+enemy.r);
  const castAt = targetPlayer === lobbyBot ? lobbyAutoCastAt : lastAutoCastAt;
  const castCodes = nextAutoCastCodes(targetPlayer, enemyInReach ? mapAuto : {...mapAuto, KeyD:false}, now, castAt);
  for (const code of castCodes) {
    castAt[code] = now;
    castFn(code);
  }
  return castCodes;
}
export function setAugmentMenu(open) {
  if(!player)return;
  if(open&&player.augments.length<offerCount(player.lv,player.bonusAugments)&&!tutorialLessonReady(player,performance.now()))return;
  player.augmentMenuOpen=open;player.augmentMenuAt=0;
  setSkillPause(player,open||!!player.manualPaused,performance.now());
}
export async function startDpsRun(settings){
  const current=player;
  if(!current?.dps||current.dps.phase!=='ready')return;
  await map.startDps(current,settings);
  if(player!==current)return;
  current.manualPaused=false;
  setSkillPause(current,false,performance.now());
  map.requestSync();
}
export function setManualPause(paused) {
  if(!player)return;
  player.manualPaused=!!paused;
  setSkillPause(player,!!player.augmentMenuOpen||player.manualPaused,performance.now());
  map.requestSync();
}
export function toggleManualPause() {
  if(!player)return;
  setManualPause(!player.manualPaused);
}
export async function chooseAugment(id) {
  if(!player)return;
  const current=player;
  const before={
    loadout:[...(current.loadout||[])],
    spells:[...(current.spells||[])],
    augments:[...(current.augments||[])],
  };
  await map.chooseAugment(current,id);
  const pending=current.augments.length<offerCount(current.lv,current.bonusAugments);
  const now=performance.now();
  const guided=current.tutorial&&!current.tutorialFinished;
  current.augmentMenuOpen=current.dps?current.dps.phase==='draft':pending&&!guided;
  if(current.dps&&!current.augmentMenuOpen)current.manualPaused=true;
  if(guided){
    current.tutorialPhase=['thrust','reverse','ignite','wind','carousel'][current.augments.length-1];
    current.augmentMenuAt=pending?now+LEVEL_UP_MENU_DELAY:0;
    map.requestSync();
  }
  setSkillPause(current,current.augmentMenuOpen||current.manualPaused,now);
  resetChosenCooldowns(current,before,id,{skipAbility:guided});
  if(guided&&id===LEARN_PREFIX+'thrust'){
    current.skills.charges=0;
    current.skills.cooldowns.thrust=(current.skills.pauseAt??now)+SKILLS.find(skill=>skill.id==='thrust').cooldown;
  }
}
// JPEG of the game canvas for playtest memos (long side capped at 1600px).
export function captureScreenshot(maxSide=1600) {
  try {
    const src=typeof document!=='undefined'&&document.getElementById('gameboard');
    if(!src||!src.width||!src.height)return null;
    const k=Math.min(1,maxSide/Math.max(src.width,src.height));
    const out=document.createElement('canvas');
    out.width=Math.round(src.width*k);out.height=Math.round(src.height*k);
    const c=out.getContext('2d');
    if(!c)return null;
    c.fillStyle='#000';c.fillRect(0,0,out.width,out.height);
    c.drawImage(src,0,0,out.width,out.height);
    const url=out.toDataURL('image/jpeg',.82);
    return /^data:image\/jpeg;base64,/.test(url)?url:null;
  } catch(err) {return null;}
}
export async function sendPlaytestMemo(text,{screenshot,...ctx}={}) {
  if(!player)return map.sendMemo({id:ctx.screen||'lobby'},text,ctx,screenshot);
  const threat=map.threat||{};
  return map.sendMemo(player,text,{...ctx,mode:player.mode||'pve',threat:threat.level,combatSec:Math.round((threat.elapsed||0)/1000),lv:player.lv,hp:Math.round(player.hp),hpmax:player.hpmax},screenshot);
}
// Dev debug console: jump the PvE run to a boss and, if asked, raise the
// level to what a normal run would have by then (XP lives on the client).
export async function debugJumpToBoss(boss,level) {
  if(!player)throw new Error('플레이 중이 아닙니다');
  if((player.mode||'pve')!=='pve')throw new Error('PvE에서만 쓸 수 있습니다');
  const res=await map.debugBoss(player,boss);
  if(level){const need=xpForLevel(level)-player.xp;if(need>0)player.xpup(need);}
  return res;
}
export async function rerollAugment(index) {
  if(player)await map.rerollAugment(player,index);
}
export async function chooseSynergyFocus(synergyId) {
  if(player)await map.chooseSynergyFocus(player,synergyId);
}
export default function Canvas({myref, onStatus, lowSpec = false}) {
  const canvasRef = useRef(null);
  const lensRef = useRef(null);
  const lowSpecRef = useRef(lowSpec);
  useEffect(() => { lowSpecRef.current = lowSpec; }, [lowSpec]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const lens = createIntroLens(lensRef.current);
    let size = {width: 0, height: 0, dpr: 1};
    let animation;
    let previousTime;
    let lowResolution;
    let nextDraw = 0;
    let resizePending = true;
    let lastBattleDrawAt;
    let pausedFrameAt;
    let deathScene;
    let reviveFrame;
    let trackedPlayer = null;
    let previousActiveFrame;
    let frameWindowStartedAt;
    let frameWindowCount = 0;
    let slowFrameCount = 0;
    let slowFrameWindows = 0;
    let slowFrames = false;
    const resetFrameWindow = () => {
      previousActiveFrame = undefined;
      frameWindowStartedAt = undefined;
      frameWindowCount = 0;
      slowFrameCount = 0;
      slowFrameWindows = 0;
    };
    const activeForeground = () => document.visibilityState === 'visible' && document.hasFocus();
    const holdBattleFrame = () => player && !player.dead()
      && (player.augmentPaused || player.manualPaused || player.tutorialConfirm || player.introPaused);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const clearJoystick = () => setJoystickMove(0, 0);
    const endRun = (fallen, time, quit = false) => {
      quitRequested = false;
      clearRunResume();
      const scoreEligible = !localUnlockMode && !fallen.tutorial && !fallen.dps && fallen.mode !== 'pvp';
      const scene = deathScene = {
        quit,
        resultReady: false,
        fallen: {...fallen, pos: {x: fallen.pos.x, y: fallen.pos.y}},
        startedAt: time,
        result: {
          id: fallen.id,
          lv: fallen.lv,
          xp: fallen.xp,
          survivalSeconds: Math.max(0, Math.floor((time - runStartedAt) / 1000)),
          quit,
          revives: fallen.revivesUsed || 0,
          difficulty: fallen.difficulty,
          recordAccountId: myref.current.recordAccountId,
          scoreEligible,
          newPersonalBest: scoreEligible && myref.current.saveBest?.(fallen.difficulty, fallen.xp, fallen.id),
          slowFrames: slowFrames && !lowSpecRef.current,
          dps: fallen.dps,
          coinsEarned: takeRunCoinTally(),
          build: {
            originBlessings: (fallen.originBlessings || []).slice(),
            skills: (fallen.loadout || []).slice(),
            spells: (fallen.spells || []).slice(),
            augments: (fallen.augments || []).concat(fallen.replacedRunAugments || []),
          },
        },
      };
      player = null;
      trackedPlayer = null;
      resetFrameWindow();
      lastAutoCastAt = {};
      clearJoystick();
      const removal = map.kill(fallen, quit ? 'quit' : 'kill');
      if (fallen.dps) {
        removal.then(result => {
          if (result) scene.result.dps = result;
        }).catch(() => {}).finally(() => { scene.resultReady = true; });
      } else {
        removal.then(res => {
          if (res && res.runWallet) scene.result.runWallet = res.runWallet;
          if (res && res.recap) scene.result.recap = res.recap;
          if (res && res.stats) scene.result.stats = res.stats;
          if (res && res.build) scene.result.build = res.build;
        }).catch(() => {}).finally(() => { scene.resultReady = true; });
      }
      onStatus(null, socket.connected, socket.error);
    };
    // On death: offer a coin revive when allowed, otherwise end the run.
    const onDeath = (fallen, time) => {
      if (fallen.revivePrompt) return;
      const cost = reviveCost(fallen);
      const eligible = !fallen.dps && !fallen.tutorial && !fallen.reviveDeclined && fallen.mode !== 'pvp';
      if (!eligible || getCoins() < cost) { endRun(fallen, time); return; }
      fallen.reviveStartedAt = time;
      fallen.revivePrompt = {cost, animating: true};
      reviveFrame = undefined;
      fallen.manualPaused = true;
      input.clear();
      clearJoystick();
      setSkillPause(fallen, true, time);
      map.requestSync();
      map.sync(fallen, time);
    };
    const resize = () => {
      resizePending = false;
      nextDraw = 0;
      lowResolution = lowSpecRef.current;
      const maxDpr = lowResolution ? 1 : (window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2);
      // Size the backing store from the canvas' real CSS box, not
      // window.innerWidth/Height: on phones the browser-chrome-aware viewport
      // (100dvh) and innerHeight disagree, and the mismatch stretched the art
      // non-uniformly while hit geometry stayed in true world units.
      const box = canvas.getBoundingClientRect();
      const width = box.width || canvas.clientWidth || window.innerWidth;
      const height = box.height || canvas.clientHeight || window.innerHeight;
      size = {width, height, dpr: Math.min(window.devicePixelRatio || 1, maxDpr)};
      canvas.width = Math.round(size.width * size.dpr);
      canvas.height = Math.round(size.height * size.dpr);
    };
    const requestResize = () => { resizePending = true; };
    // 로비 배경 전투: 화면 크기와 로비 카드가 덮은 영역을 월드 좌표(로비 카메라 기준)로 바꿔 조종에 넘긴다.
    const lobbySteer = {orbitUntil: 0, orbitDir: 1};
    const mobileLobby = window.matchMedia('(max-width: 760px), (pointer: coarse)');
    let lobbyArea = null, lobbyAreaAt = -1e9;
    const lobbyBounds = time => {
      if (lobbyArea && time - lobbyAreaAt < 400 && time >= lobbyAreaAt) return lobbyArea;
      lobbyAreaAt = time;
      const zoom = arenaZoom(size) || 1;
      const bounds = {hx: Math.max(120, size.width / 2 / zoom - 40), hy: Math.max(120, size.height / 2 / zoom - 50)};
      const panel = document.querySelector('.lobby-columns'), c = canvas.getBoundingClientRect();
      let block = null;
      if (panel && c.width) {
        const a = panel.getBoundingClientRect(), k = size.width / c.width;
        const sx = v => ((v - c.left) * k - size.width / 2) / zoom, sy = v => ((v - c.top) * k - size.height / 2) / zoom;
        block = {x0: sx(a.left), x1: sx(a.right), y0: sy(a.top), y1: sy(a.bottom)};
      }
      lobbyArea = {bounds, block};
      return lobbyArea;
    };
    const startLobbyBot = async time => {
      lobbyJoining = true;
      try {
        const {bounds, block} = lobbyBounds(time);
        const start = lobbyStartPoint(bounds, block);
        const bot = new Player('lobby', start.x, start.y);
        if (!mobileLobby.matches) holdLobbyHero(bot, bounds, block);
        bot.lobby = true;
        const usable = list => list.map(item => item.id).filter(id => !RETIRED.has(id));
        bot.loadout = pickRandom(usable(SKILLS), LOBBY_SKILLS);
        bot.spells = pickRandom(usable(SPELLS), LOBBY_SPELLS);
        bot.skills = createSkills();
        bot.difficulty = 'normal';
        bot.hpmax = bot.hp = rulesStats(1, [], 'normal', false, META.compileMeta(getMetaState(), true, 'normal')).hpmax;
        bot.augmentMenuOpen = false;
        bot.manualPaused = false;
        bot.introPaused = false;
        await map.addPlayer(bot);
        // 기다리는 사이 실제 런이 시작됐으면 바로 내보낸다.
        if (lobbyBlocked || player) { map.kill(bot, 'quit'); return; }
        map.reset();
        map.onBlast = blast => addEffect(blast.kind === 'pop' ? 'balloonPop' : 'bomb', blast, '');
        resetEffects();
  resetRouletteUi();
        map.setActivePlayer(bot);
        lobbyBot = bot;
      } catch (err) {
        lobbyRetryAt = performance.now() + LOBBY_RETRY_MS * 2;
      } finally {
        lobbyJoining = false;
      }
    };
    const onLobbyDeath = (fallen, time) => {
      if (lobbyBot !== fallen) return;
      map.kill(fallen, 'kill');
      lobbyBot = null;
      lobbyFallen = {fallen, at: time};
      lobbyRetryAt = time + LOBBY_RETRY_MS;
    };
    const updateLobby = (time, dt) => {
      if (lobbyBot) {
        const {bounds, block} = lobbyBounds(time);
        // 서버가 화면 밖 적을 안으로 밀어 넣고 못 나가게 하도록 화면 반경(월드 좌표)을 알린다.
        lobbyBot.lobbyView = {hx: bounds.hx + 20, hy: bounds.hy + 20};
        const pickups = (map.itemList || []).concat((map.orbs || []).filter(o => o.xp > 0 && !o.heal && !['capture', 'chest', 'augment'].includes(o.kind)));
        const move = lobbyBotMove(lobbyBot, map.enemyList || [], pickups, bounds, block, lobbySteer, time);
        const bot = lobbyBot;
        if (!bot.dead()) runAutoCast(performance.now(), bot, code => castAs(bot, code), LOBBY_AUTO_CAST);
        frameUpdate(bot, {}, onLobbyDeath, time, dt, move);
        // 모바일은 로비 카드가 화면 대부분을 덮으므로 여백 제한을 두지 않는다.
        if (!mobileLobby.matches) holdLobbyHero(bot, bounds, block);
      } else if (!lobbyJoining && !lobbyBlocked && time >= lobbyRetryAt && socket.connected && activeForeground() && size.width) {
        startLobbyBot(time);
      }
    };
    const drawReviveScene = (fallen, time) => {
      if (!canvas.width || !canvas.height) return false;
      const reduced = reducedMotion.matches;
      const elapsed = time - fallen.reviveStartedAt;
      // Play the full hit -> stagger -> collapse before freezing the frame for the iris.
      if (!reduced && elapsed < DEATH_ANIM_MS) {
        draw(ctx, fallen, size, time, reduced, {deathElapsed: elapsed});
        return false;
      }
      if (!reviveFrame) {
        draw(ctx, fallen, size, time, reduced, {deathElapsed: elapsed, holdDeathPose: true});
        reviveFrame = document.createElement('canvas');
        reviveFrame.width = canvas.width;
        reviveFrame.height = canvas.height;
        reviveFrame.getContext('2d').drawImage(canvas, 0, 0);
      }
      return drawReviveIris(ctx, reviveFrame, size, fallen.r, elapsed, reduced);
    };
    const input = bindGameInput(window, () => !!player && !player.revivePrompt && !player.augmentPaused, activateSkill);
    window.addEventListener('blur', clearJoystick);
    const onRouletteKey = (e) => {
      if ((e.code === 'Space' || e.key === ' ') && isDoomRoulettePaused()) {
        e.preventDefault();
        brakeDoomRoulette(performance.now());
      }
    };
    const onRouletteClick = () => {
      if (isDoomRoulettePaused()) brakeDoomRoulette(performance.now());
    };
    window.addEventListener('keydown', onRouletteKey);
    canvas.addEventListener('pointerdown', onRouletteClick);
    const resetFrameTracking = () => resetFrameWindow();
    document.addEventListener('visibilitychange', resetFrameTracking);
    window.addEventListener('focus', resetFrameTracking);
    window.addEventListener('resize', requestResize);
    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(requestResize) : null;
    if (resizeObserver) resizeObserver.observe(canvas);
    const status = setInterval(() => {
      const now = performance.now();
      const at = player?.skills?.pauseAt ?? now;
      const elapsed=player?Math.max(0,at-(player.skills.bonusSkillsAt||at)):0;
      const bonusSkills=player&&Array.isArray(player.skills.bonusSkills)?player.skills.bonusSkills.map(bs=>({...bs,remaining:bs.active?0:Math.max(0,(bs.remaining||0)-elapsed),activeRemaining:bs.active?Math.max(0,(bs.activeRemaining||0)-elapsed):0})):[];
      onStatus(player ? {
        name: player.name, hp: player.hp, hpmax: player.hpmax, dotDamage:player.debuffs?.dotDamage, xp: player.xp, lv: player.lv, hasMoved: !!player.hasMoved,
        skills: skillSnapshot(player, now), bonusSkills, direction: player.skills.direction,
        enemies: map.enemyList.length, bonusAugments:player.bonusAugments||0, augments: [...player.augments],
        originBlessings: player.originBlessings || [],
        augmentProgress: augmentProgress(player, now), buffBar: buildBuffBar(player, bonusSkills, now), lostAugments: player.lostAugments,
        slowFrames: slowFrames && !lowSpecRef.current,
        intro: !reducedMotion.matches && introProgress(now) < 1,
        augmentMenuOpen: player.augmentMenuOpen, augmentLive: !!player.augmentMenuOpen && !player.augmentPaused,
        manualPaused: !!player.manualPaused,
        revivePrompt: player.revivePrompt || null, reviveBusy: !!player.reviveBusy,
        augmentOffer: player.augmentOffer || null, lastAugmentGrant: player.lastAugmentGrant || null, spells: player.spells, threat: map.threat,
        difficulty: player.difficulty,
        mode: player.mode,
        dps: player.dps,
        skillCap: (player.tutorial || player.mode === 'pvp') ? 4 : require('./gameRules').skillCap(player.augments),
        baseSpellCap: (player.tutorial || player.mode === 'pvp') ? 2 : require('./gameRules').baseSpellCap(undefined, player.augments),
        skillUpgradeMax: (player.tutorial || player.mode === 'pvp') ? 5 : require('./gameRules').skillUpgradeMax(undefined, player.augments),
        tutorialCast: player.tutorialCast?.step,
        tutorialCarouselCasts: (player.tutorialCarouselEvents || []).filter(at => performance.now() - at >= TUTORIAL_CONFIRM_DELAY_MS).length,
        tutorialEmberPending: !!(player.tutorialEmberAt && player.tutorialCast?.step === 3 && performance.now() - player.tutorialCast.at >= TUTORIAL_CONFIRM_DELAY_MS),
        tutorialPhase: player.tutorialPhase==='basic'&&player.tutorialBasicHit?'basicKill':player.tutorialPhase,
        tutorialConfirm: !!player.tutorialConfirm,
        tutorialResult: player.tutorialConfirm?.text,
        tutorialComplete: !!player.tutorialComplete,
        tutorialRun: player.tutorial,
      } : null, socket.connected, socket.error);
    }, 100);
    // Schedule the next frame first: one exception used to end the loop for good,
    // freezing the arena while the React HUD stayed clickable (seen on phones at the first boss).
    const render = time => {
      animation = window.requestAnimationFrame(render);
      try {
        renderFrame(time);
      } catch (err) {
        // A throw can leave ctx.save() unbalanced; resizing the canvas resets its whole state.
        canvas.setAttribute('width', String(canvas.width));
        reportFrameError(err);
      }
    };
    const renderFrame = time => {
      const dt=previousTime===undefined?1/60:Math.min(1/30,Math.max(0,(time-previousTime)/1000));
      previousTime=time;
      if (player !== trackedPlayer) {
        trackedPlayer = player;
        lastBattleDrawAt = undefined;
        pausedFrameAt = undefined;
        slowFrames = false;
        resetFrameWindow();
      }
      if (!player || player.dead() || holdBattleFrame() || !activeForeground()) {
        resetFrameWindow();
      } else {
        if (previousActiveFrame !== undefined) {
          const frameGap = time - previousActiveFrame;
          if (!lowSpecRef.current && !slowFrames) {
            if (frameWindowStartedAt === undefined) frameWindowStartedAt = previousActiveFrame;
            frameWindowCount++;
            if (frameGap > 40) slowFrameCount++;
            if (time - frameWindowStartedAt >= 5000) {
              const isSlowWindow = frameWindowCount > 0 && slowFrameCount / frameWindowCount >= 0.2;
              slowFrameWindows = isSlowWindow ? slowFrameWindows + 1 : 0;
              if (slowFrameWindows >= 2) slowFrames = true;
              frameWindowStartedAt = time;
              frameWindowCount = 0;
              slowFrameCount = 0;
            }
          }
        }
        previousActiveFrame = time;
      }
      if(player&&quitRequested){
        // Quitting skips the death animation: show the result right away and fade out.
        endRun(player,time,true);
        deathScene.startedAt=time-DEATH_HOLD_MS;
      } else if(player?.dps?.phase==='done'&&!player.dead()){
        endRun(player,time,true);
        deathScene.startedAt=time-DEATH_HOLD_MS;
      } else if(player){
        deathScene = null;
        if (canvas.style.opacity) canvas.style.opacity = '';
        if(player.tutorial&&!player.tutorialFinished&&!player.manualPaused&&player.lv>=5
          &&player.augments.length===5&&tutorialLessonReady(player,performance.now())){
          player.tutorialComplete=true;
          setManualPause(true);
        }
        if(!player.dead()&&!player.augmentPaused&&!player.tutorialConfirm)runAutoCast(performance.now());
        frameUpdate(player,input.keys,onDeath,time,dt,joystickMove);
      } else if (!deathScene) updateLobby(time, dt);
      const intro = player && !reducedMotion.matches ? introProgress(time) : 1;
      if (intro >= 1 && introStartedAt) {
        introStartedAt = 0;
        if (player) {
          player.introPaused = false;
          map.requestSync();
        }
        lens.hide();
      }
      // Keep drawing through the opening pause so the intro camera can finish.
      if (holdBattleFrame() && lastBattleDrawAt !== undefined && intro >= 1) {
        if (pausedFrameAt === undefined) pausedFrameAt = lastBattleDrawAt;
        // Updating the backing store also clears the last frame. Defer it until play resumes.
        return;
      }
      if (pausedFrameAt !== undefined) {
        if (player) resumeEffects(pausedFrameAt, time);
        pausedFrameAt = undefined;
        nextDraw = 0;
      }
      if (resizePending || lowResolution !== lowSpecRef.current) resize();
      if (lowResolution) {
        if (time + .5 < nextDraw) return;
        const interval = 1000 / 30;
        nextDraw = nextDraw && time - nextDraw < interval ? nextDraw + interval : time + interval;
      }
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      if (deathScene) {
        const elapsed = time - deathScene.startedAt;
        const progress = Math.max(0, Math.min(1, (elapsed - DEATH_HOLD_MS) / DEATH_FADE_MS));
        const eased = progress * progress * (3 - 2 * progress);
        const zoomScale = reducedMotion.matches ? 1 : 1 - .22 * eased;
        if (deathScene.fallen.reviveDeclined) drawReviveScene(deathScene.fallen, time);
        else draw(ctx, deathScene.fallen, size, time, reducedMotion.matches, {deathElapsed: deathScene.quit ? undefined : elapsed, zoomScale});
        canvas.style.opacity = String(1 - eased);
        if (elapsed >= DEATH_HOLD_MS && deathScene.resultReady && !deathScene.resultShown) {
          deathScene.resultShown = true;
          myref.current.appearThis(deathScene.result);
        }
        if (progress === 1 && deathScene.resultShown) {
          if (process.env.NODE_ENV==='production'&&!deathScene.result.dps) reloadIfUpdated(deathScene.result);
          deathScene = null;
          reviveFrame = undefined;
          resetEffects();
  resetRouletteUi();
          lobbyBlocked = false;
          lobbyRetryAt = time + 600;
        }
      } else if (canvas.style.opacity !== '0') {
        if (player?.revivePrompt) {
          if (drawReviveScene(player, time) && player.revivePrompt.animating) {
            player.revivePrompt = {...player.revivePrompt, animating: false};
          }
        } else {
          reviveFrame = undefined;
          if (intro < 1) {
            const eased = 1 - Math.pow(1 - intro, 3);
            draw(ctx, player, size, time, false, {zoomScale: INTRO_WIDE_ZOOM + (1 - INTRO_WIDE_ZOOM) * eased});
            lens.render(canvas, INTRO_BULGE * (1 - eased));
          } else if (player || !(lobbyBot || lobbyFallen)) draw(ctx, player, size, time, reducedMotion.matches);
          else if (lobbyBot) draw(ctx, lobbyBot, size, time, reducedMotion.matches, {cameraAt: LOBBY_CAMERA});
          else {
            const elapsed = time - lobbyFallen.at;
            if (elapsed > DEATH_ANIM_MS + 900) { lobbyFallen = null; draw(ctx, null, size, time, reducedMotion.matches); }
            else draw(ctx, lobbyFallen.fallen, size, time, reducedMotion.matches, {deathElapsed: elapsed, cameraAt: LOBBY_CAMERA});
          }
        }
        if (player) lastBattleDrawAt = time;
      }
    };
    animation = window.requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animation);
      lens.hide();
      clearInterval(status);
      window.removeEventListener('resize', requestResize);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('blur', clearJoystick);
      window.removeEventListener('keydown', onRouletteKey);
      canvas.removeEventListener('pointerdown', onRouletteClick);
      document.removeEventListener('visibilitychange', resetFrameTracking);
      window.removeEventListener('focus', resetFrameTracking);
      setJoystickMove(0, 0);
      input.dispose();
      // 화면을 떠나면 로비 영웅도 Worker에서 내보내고, 다시 그려질 때 새로 세운다.
      dismissLobbyBot();
      lobbyBlocked = false;
    };
  }, [myref, onStatus]);
  return <><canvas ref={canvasRef} className="arena-canvas" id="gameboard" aria-label="Game arena. Use arrow keys or touch joystick to move. Skills cast automatically; with spell auto-cast off, Use the keys shown on each spell slot to cast spells."/>
    <canvas ref={lensRef} className="arena-lens" aria-hidden="true"/></>;
}
export {makePlayer};
