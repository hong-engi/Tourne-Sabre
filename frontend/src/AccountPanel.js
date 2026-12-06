import React, {useCallback, useEffect, useRef, useState} from 'react';
import {readPersonalBest, readPersonalBestRun, savePersonalBest} from './personalBest';
import {bindCoinAccount, flushCoins} from './coins';

const {PVE_DIFFICULTIES} = require('./gameRules');
const DIFFICULTIES = Object.keys(PVE_DIFFICULTIES);
const ACCOUNT_PATH = process.env.NODE_ENV === 'development' ? '/api/account' : '/account';
const importedThisPage = new Set();
let googleScript;

async function accountRequest(path = '', method = 'GET', body) {
  const response = await fetch(ACCOUNT_PATH + path, {
    method,
    credentials: 'same-origin',
    keepalive: path === '/best',
    headers: body ? {'Content-Type': 'application/json'} : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw Object.assign(new Error('Account request failed'), {status: response.status});
  return response.status === 204 ? null : response.json();
}

function importKey(id) {
  return `tourne-sabre-account-imported:${id}`;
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

export function useAccount(enabled) {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState(false);
  const [, refreshRecords] = useState(0);
  const currentId = useRef(null);

  const load = useCallback(async () => {
    try {
      const status = await accountRequest();
      if (status.account) applyScores(status.account);
      currentId.current = status.account?.id ?? null;
      setConfig(status);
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
      const {account} = await accountRequest('/best', 'PUT', {accountId: id, best});
      if (account.id !== id) return;
      applyScores(account);
      if (importGuest) markGuestImported(id);
      if (currentId.current !== id) return;
      refreshRecords(value => value + 1);
      setSyncError(false);
    } catch (failure) {
      if (currentId.current !== id) return;
      if (failure.status === 401 || failure.status === 409) load();
      else setSyncError(true);
    }
  }, [load]);

  const id = config?.account?.id ?? null;
  const loaded = config !== null;
  useEffect(() => {
    // Wait for the first account answer so a signed-in player's coins never show the guest wallet.
    if (loaded) bindCoinAccount(config.account || null);
  }, [loaded, config?.account]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const signIn = useCallback(async credential => {
    setBusy(true);
    setError('');
    try {
      const {account} = await accountRequest('/google', 'POST', {credential});
      applyScores(account);
      currentId.current = account.id;
      setConfig(previous => ({...previous, account}));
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
      setConfig(previous => ({...previous, account: null, nonce: null}));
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

  return {config, id, busy, error, syncError, signIn, signOut, retry: id ? () => sync(id) : load, saveBest};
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
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const target = button.current;
    let cancelled = false;
    loadGoogle().then(google => {
      if (cancelled) return;
      google.initialize({client_id: clientId, nonce, callback: ({credential}) => {
        if (credential) onSignIn(credential);
      }});
      google.renderButton(target, {type: 'icon', theme: 'filled_black', size: 'medium', locale: 'ko'});
    }).catch(() => {
      if (!cancelled) setError(true);
    });
    return () => { cancelled = true; target.replaceChildren(); };
  }, [attempt, clientId, nonce, onSignIn]);
  return <>
    <div ref={button} hidden={error}/>
    {!error && <span>Google 로그인</span>}
    {error && <>
      <span role="status">Google 로그인 버튼을 불러올 수 없습니다.</span>
      <button type="button" className="mode-switch-btn" onClick={() => {
        setError(false);
        setAttempt(value => value + 1);
      }}>다시 시도</button>
    </>}
  </>;
}

export default function AccountPanel({account}) {
  const {config, id, busy, error, syncError, signIn, signOut, retry} = account;
  if (!id && !config?.clientId && !error) return null;
  if (config?.origin && config.origin !== window.location.origin) return null;
  return <div className="lobby-dock-button account-panel">
    {id ? <>
      <span>Google 연결됨</span>
      <button type="button" className="mode-switch-btn" disabled={busy} onClick={signOut}>로그아웃</button>
    </> : !busy && config?.nonce && <GoogleSignIn clientId={config.clientId} nonce={config.nonce} onSignIn={signIn}/>}
    {busy && <span role="status">계정 확인 중…</span>}
    {error && <span role="status">{error}</span>}
    {syncError && <span role="status">기록 동기화 대기 중</span>}
    {(syncError || (error && !config?.nonce && !id)) && <button type="button" className="mode-switch-btn" disabled={busy} onClick={retry}>다시 시도</button>}
  </div>;
}
