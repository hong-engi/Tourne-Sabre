import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {API_ORIGIN} from './apiConfig';

// Lobby scoreboard: best runs per board, served by GET /scores.
// Score = XP at the end of the run (the number on the Reign Ended screen).
export const BOARDS = [
  {id: 'pve', label: 'PvE', title: 'PvE 솔로 (일반)'},
  {id: 'easy', label: '쫄보', title: 'PvE 솔로 · 쫄보 모드 (경험치 2배라 따로 집계)'},
  {id: 'pvp', label: 'PvP', title: 'PvP 멀티로 시작한 판'},
];
const LIMIT = 10;

const LEADERBOARD_ICON = [
  '..######..',
  '##########',
  '#.######.#',
  '#.######.#',
  '..######..',
  '...####...',
  '....##....',
  '...####...',
  '..######..',
];
export function PixelLeaderboard({className = 'scoreboard-icon'}) {
  const rects = [];
  LEADERBOARD_ICON.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className={className} viewBox="0 0 10 9" width="20" height="18" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(2, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function Scoreboard({id, highlightId, refreshKey, initialBoard = 'pve'}) {
  const [board, setBoard] = useState(initialBoard);
  const [state, setState] = useState({loading: true, entries: [], storage: null, error: false});

  useEffect(() => {
    let alive = true;
    const load = () => axios.get(`${API_ORIGIN}/scores`, {params: {board, limit: LIMIT}, timeout: 5000})
      .then(r => { if (alive) setState({loading: false, entries: (r.data && r.data.entries) || [], storage: r.data && r.data.storage, error: false}); })
      .catch(() => { if (alive) setState(prev => ({...prev, loading: false, error: true})); });
    setState(prev => ({...prev, loading: true}));
    load();
    // A run that just ended is saved a moment after the lobby opens.
    const again = refreshKey ? setTimeout(load, 1500) : null;
    return () => { alive = false; if (again) clearTimeout(again); };
  }, [board, refreshKey]);

  const {loading, entries, storage, error} = state;
  return <section id={id} className="scoreboard" aria-label="스코어보드">
    <header className="scoreboard-head">
      <h2><PixelLeaderboard/><span>Hall of Blades</span></h2>
      <div className="scoreboard-tabs" role="tablist" aria-label="기록 종류">
        {BOARDS.map(b => <button key={b.id} type="button" role="tab" title={b.title}
          aria-selected={board === b.id} className={`scoreboard-tab${board === b.id ? ' scoreboard-tab-on' : ''}${b.id === 'easy' ? ' scoreboard-tab-easy' : ''}`}
          onClick={() => setBoard(b.id)}>{b.label}</button>)}
      </div>
    </header>
    <div className="scoreboard-body">
      <table className="scoreboard-table">
        <thead><tr><th scope="col">#</th><th scope="col">이름</th><th scope="col">점수</th><th scope="col" title="도달한 위협도">위협</th><th scope="col">Lv</th><th scope="col">시간</th></tr></thead>
        <tbody>
          {entries.map((e, i) => <tr key={e.id || `${e.playerId}-${i}`} className={highlightId && e.playerId === highlightId ? 'scoreboard-mine' : undefined}>
            <td className="scoreboard-rank">{i + 1}</td>
            <td className="scoreboard-name" title={e.visitedPvp ? `${e.name} (도중에 PvP 이동)` : e.name}>{e.name}{e.visitedPvp && board !== 'pvp' ? <em>PvP</em> : null}</td>
            <td className="scoreboard-score">{Number(e.score || 0).toLocaleString()}</td>
            <td>{e.peakThreat}</td>
            <td>{e.lv}</td>
            <td>{formatDuration(e.durationSec)}</td>
          </tr>)}
        </tbody>
      </table>
      {!entries.length && <p className="scoreboard-empty">{loading ? '불러오는 중…' : error ? '기록을 불러오지 못했습니다.' : '아직 기록이 없습니다. 첫 기록을 남겨 보세요!'}</p>}
    </div>
    <p className="scoreboard-note">점수 = 판이 끝날 때의 경험치{storage && storage !== 'mongo' ? ' · 임시 기록(재시작 시 초기화)' : ''}</p>
  </section>;
}
