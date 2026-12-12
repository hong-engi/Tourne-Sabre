import React, {useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState} from 'react';
import {readPersonalBest, readPersonalBestRun, savePersonalBest} from './personalBest';
import {bindCoinAccount, flushCoins} from './coins';
import {bindMetaAccount} from './metaStore';
import {markTutorialSeen, tutorialSeen} from './ControlsTutorial';

const {PVE_DIFFICULTIES} = require('./gameRules');
const DIFFICULTIES = Object.keys(PVE_DIFFICULTIES);
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';
const importedThisPage = new Set();
let googleScript;

async function accountRequest(path = '', method = 'GET', body) {
  const response = await fetch(ACCOUNT_PATH + path, {
    method,
    credentials: 'same-origin',
    keepalive: path === '/best' || path === '/nickname',
    headers: body ? {'Content-Type': 'application/json'} : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Object.assign(new Error('Account request failed'), {status: response.status});
  return response.status === 204 ? null : response.json();
}

function importKey(id) {
  return `arcblade-account-imported:${id}`;
}

function needsGuestImport(id) {
  if (importedThisPage.has(id)) return false;
  try { return window.localStorage.getItem(importKey(id)) !== '1'; }
  catch { return true; }
}

function markGuestImported(id) {
  importedThisPage.add(id);
  try { window.localStorage.setItem(importKey(id), '1'); } catch { /* Storage may be blocked. */ }
}

function applyScores(account) {
  for (const difficulty of DIFFICULTIES) savePersonalBest(difficulty, account.best[difficulty], account.id);
}

export function useAccount(enabled, guestNickname) {
  const [config, setConfig] = useState(null);
  const [coinsReady, setCoinsReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState(false);
  const [savingNickname, setSavingNickname] = useState(false);
  const [nicknameErrorId, setNicknameErrorId] = useState(null);
  const [localTutorials, setLocalTutorials] = useState(() => new Set(tutorialSeen() ? [null] : []));
  const [, refreshRecords] = useState(0);
  const currentId = useRef(null);
  const id = config?.account?.id ?? null;
  const cachedTutorial = useMemo(() => id !== null && tutorialSeen(id), [id]);
  const localTutorialCompleted = localTutorials.has(null) || localTutorials.has(id) || cachedTutorial;
  const tutorialCompleted = localTutorialCompleted || config?.tutorialCompleted === true;

  const rememberTutorial = useCallback((accountId = null) => {
    markTutorialSeen(accountId);
    setLocalTutorials(previous => previous.has(accountId) ? previous : new Set(previous).add(accountId));
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      const status = await accountRequest();
      if (status.account) applyScores(status.account);
      currentId.current = status.account?.id ?? null;
      setConfig({...status, nickname: status.account?.nickname ?? null, tutorialCompleted: status.account?.tutorialCompleted});
      setError('');
    } catch {
      setError('계정 서비스에 연결할 수 없습니다.');
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const sync = useCallback(async id => {
    if (currentId.current !== id) return;
    const importGuest = needsGuestImport(id);
    const best = {};
    for (const difficulty of DIFFICULTIES) {
      const cached = readPersonalBest(difficulty, id) ?? -1;
      const guest = importGuest ? readPersonalBestRun(difficulty) : null;
      const score = Math.max(cached, guest?.xp ?? -1);
      if (guest && guest.xp >= cached) savePersonalBest(difficulty, guest.xp, id, guest.runId);
      if (score >= 0) best[difficulty] = score;
    }
    if (importGuest) refreshRecords(value => value + 1);
    try {
      const {account} = await accountRequest('/best', 'PUT', {accountId: id, best, tutorialCompleted: localTutorialCompleted});
      if (account.id !== id) return;
      applyScores(account);
      if (importGuest) markGuestImported(id);
      if (currentId.current !== id) return;
      if (account.tutorialCompleted) {
        setConfig(previous => previous?.account?.id === id && !previous.tutorialCompleted
          ? {...previous, tutorialCompleted: true} : previous);
      }
      refreshRecords(value => value + 1);
      setSyncError(false);
    } catch (failure) {
      if (currentId.current !== id) return;
      if (failure.status === 401 || failure.status === 409) load();
      else setSyncError(true);
    }
  }, [load, localTutorialCompleted]);

  const canSignIn = Boolean(!id && !busy && config?.nonce && (!config.origin || config.origin === window.location.origin));
  const nickname = config?.nickname ?? null;
  const loaded = config !== null;
  const coinAccount = config?.account;
  useEffect(() => {
    if (!loaded) return;
    bindCoinAccount(coinAccount || null);
    bindMetaAccount(coinAccount || null);
    setCoinsReady(true);
  }, [loaded, coinAccount]);
  useEffect(() => {
    if (!id) return;
    setSyncError(false);
    const retry = () => { sync(id); flushCoins(); };
    retry();
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('focus', retry);
    };
  }, [id, sync]);

  const writeNickname = useCallback(async (accountId, value, ifUnset) => {
    const saved = await accountRequest('/nickname', 'PUT', {accountId, nickname: value, ifUnset});
    if (currentId.current !== accountId) return;
    setConfig(previous => {
      if (previous?.account?.id !== accountId || (ifUnset && previous.nickname !== null)) return previous;
      return {...previous, nickname: saved.nickname};
    });
  }, []);

  useEffect(() => {
    if (id && nickname === null && guestNickname) {
      writeNickname(id, guestNickname, true).catch(() => {});
    }
  }, [id, nickname, guestNickname, writeNickname]);

  const saveNickname = async value => {
    setSavingNickname(true);
    setNicknameErrorId(null);
    try {
      await writeNickname(id, value, false);
    } catch {
      if (currentId.current === id) setNicknameErrorId(id);
    } finally {
      setSavingNickname(false);
    }
  };

  const signIn = useCallback(async (credential, guestScoreDifficulty) => {
    setBusy(true);
    setError('');
    try {
      const {account} = await accountRequest('/google', 'POST', {credential});
      applyScores(account);
      if (DIFFICULTIES.includes(guestScoreDifficulty)) {
        const guest = readPersonalBestRun(guestScoreDifficulty);
        if (guest) savePersonalBest(guestScoreDifficulty, guest.xp, account.id, guest.runId);
      }
      currentId.current = account.id;
      setNicknameErrorId(null);
      setConfig(previous => ({...previous, account, nickname: account.nickname ?? null, tutorialCompleted: account.tutorialCompleted}));
    } catch {
      await load();
      setError('Google 로그인에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  }, [load]);

  const signOut = async () => {
    setBusy(true);
    setError('');
    try {
      await accountRequest('/logout', 'POST');
      currentId.current = null;
      setConfig(previous => ({...previous, account: null, nickname: null, nonce: null, tutorialCompleted: false}));
      await load();
    } catch {
      setError('로그아웃에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const saveBest = (recordAccountId, difficulty, xp, runId) => {
    const improved = savePersonalBest(difficulty, xp, recordAccountId, runId);
    if (improved && recordAccountId) sync(recordAccountId);
    return improved;
  };

  return {
    config, id, canSignIn, coinsReady: !enabled || coinsReady, busy, error, syncError, signIn, signOut, retry: id ? () => sync(id) : load, saveBest,
    nickname, saveNickname, savingNickname, nicknameSaveFailed: !!id && nicknameErrorId === id,
    tutorialCompleted, rememberTutorial,
  };
}

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (!googleScript) {
    googleScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const google = window.google?.accounts?.id;
        if (google) resolve(google);
        else reject(new Error('Google sign-in unavailable'));
      };
      script.onerror = () => reject(new Error('Google sign-in unavailable'));
      document.head.appendChild(script);
    }).catch(error => {
      googleScript = null;
      throw error;
    });
  }
  return googleScript;
}

function GoogleSignIn({clientId, nonce, onSignIn}) {
  const button = useRef(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const target = button.current;
    let cancelled = false;
    loadGoogle().then(google => {
      if (cancelled) return;
      google.initialize({client_id: clientId, nonce, callback: ({credential}) => {
        if (credential) onSignIn(credential);
      }});
      google.renderButton(target, {type: 'standard', theme: 'filled_black', size: 'medium', locale: 'ko'});
      setStatus('ready');
    }).catch(() => {
      if (!cancelled) setStatus('error');
    });
    return () => { cancelled = true; target.replaceChildren(); };
  }, [attempt, clientId, nonce, onSignIn]);
  return <>
    <div ref={button} hidden={status === 'error'}/>
    {status === 'loading' && <span role="status">Google 로그인 버튼을 불러오는 중…</span>}
    {status === 'error' && <>
      <span role="status">Google 로그인 버튼을 불러올 수 없습니다.</span>
      <button type="button" className="mode-switch-btn" onClick={() => {
        setStatus('loading');
        setAttempt(value => value + 1);
      }}>다시 시도</button>
    </>}
  </>;
}

function PixelGoogleIcon() {
  return <svg viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path fill="#EA4335" d="M2 0h4v1h1v1H3v1H1V1h1z"/>
    <path fill="#FBBC05" d="M1 2h1v4H1V5H0V3h1z"/>
    <path fill="#34A853" d="M2 5h1v1h3v2H2V7H1V6h1z"/>
    <path fill="#4285F4" d="M4 3h4v3H7v1H6V6h1V5H4z"/>
  </svg>;
}

function PixelCheckIcon() {
  return <svg viewBox="0 0 7 6" width="7" height="6" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
    <path fill="#b7d993" d="M5 0h2v2H6v1H5v1H4v1H3v1H2V5H1V4H0V2h2v1h1V2h1V1h1z"/>
  </svg>;
}

function GoogleAccountMenu({clientId, nonce, connected, busy, onSignIn, onSignOut, openRef}) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const openDialog = useCallback(() => {
    dialog.current.showModal();
    setOpen(true);
  }, []);
  useImperativeHandle(openRef, () => openDialog, [openDialog]);
  return <>
    <button type="button" className="lobby-dock-button account-sign-in-trigger" aria-haspopup="dialog"
      aria-expanded={open} aria-label={connected ? 'Google 연결됨, 로그아웃 메뉴 열기' : undefined} disabled={busy}
      onClick={openDialog}>
      <PixelGoogleIcon/>
      {connected ? <span className="account-connected">연결됨
        <PixelCheckIcon/>
      </span> : <span>Google 로그인</span>}
    </button>
    <dialog ref={dialog} className="account-sign-in-dialog" aria-labelledby="account-sign-in-title"
      onClose={() => setOpen(false)}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
      <h2 id="account-sign-in-title">{connected ? '로그아웃할까요?' : 'Google 로그인'}</h2>
      {!connected && open && <GoogleSignIn clientId={clientId} nonce={nonce} onSignIn={onSignIn}/>}
      <form method="dialog" className="account-dialog-actions">
        <button type="submit" className="mode-switch-btn">{connected ? '취소' : '닫기'}</button>
        {connected && <button type="button" className="mode-switch-btn" disabled={busy} onClick={() => {
          dialog.current.close();
          onSignOut();
        }}>로그아웃</button>}
      </form>
    </dialog>
  </>;
}

export function AccountSettingsRow({account}) {
  const {id, busy, error, syncError, signOut, retry} = account;
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const openDialog = useCallback(() => {
    dialog.current.showModal();
    setOpen(true);
  }, []);
  if (!id) return null;
  return <div className="settings-account">
    <div className="settings-row">
      <button type="button" className="settings-label settings-account-label settings-account-trigger"
        aria-haspopup="dialog" aria-expanded={open} disabled={busy} onClick={openDialog}>
        <PixelGoogleIcon/>
        <span>Google 계정</span>
        <span className="account-connected">연결됨
          <PixelCheckIcon/>
        </span>
      </button>
      <button type="button" className="settings-option" aria-haspopup="dialog"
        aria-expanded={open} disabled={busy} onClick={openDialog}>로그아웃</button>
    </div>
    {busy && <span className="settings-account-status" role="status">계정 확인 중…</span>}
    {error && <span className="settings-account-status" role="status">{error}</span>}
    {syncError && <div className="settings-account-sync">
      <span role="status">기록 동기화 대기 중</span>
      <button type="button" className="settings-option" disabled={busy} onClick={retry}>다시 시도</button>
    </div>}
    <dialog ref={dialog} className="account-sign-in-dialog" aria-labelledby="account-sign-out-title"
      onClose={() => setOpen(false)}
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
      <h2 id="account-sign-out-title">로그아웃할까요?</h2>
      <form method="dialog" className="account-dialog-actions">
        <button type="submit" className="mode-switch-btn">취소</button>
        <button type="button" className="mode-switch-btn" disabled={busy} onClick={() => {
          dialog.current.close();
          signOut();
        }}>로그아웃</button>
      </form>
    </dialog>
  </div>;
}

export default function AccountPanel({account, openRef, guestScoreDifficulty}) {
  const {config, id, canSignIn, busy, error, syncError, signIn, signOut, retry} = account;
  const onSignIn = useCallback(credential => signIn(credential, guestScoreDifficulty), [signIn, guestScoreDifficulty]);
  if (!id && !config?.clientId && !error) return null;
  if (config?.origin && config.origin !== window.location.origin) return null;
  return <div className="lobby-dock-button account-panel">
    {(id || canSignIn) && <GoogleAccountMenu clientId={config.clientId} nonce={config.nonce}
      connected={Boolean(id)} busy={busy} onSignIn={onSignIn} onSignOut={signOut} openRef={openRef}/>}
    {busy && <span role="status">계정 확인 중…</span>}
    {error && <span role="status">{error}</span>}
    {syncError && <span role="status">기록 동기화 대기 중</span>}
    {(syncError || (error && !config?.nonce && !id)) && <button type="button" className="mode-switch-btn" disabled={busy} onClick={retry}>다시 시도</button>}
  </div>;
}
