import React, {useEffect, useState} from 'react';
import axios from 'axios';
import {API_ORIGIN} from './apiConfig';
import {readPersonalBestRun} from './personalBest';
const {ACHIEVEMENT_TITLE_MAP} = require('./achievements');

const BOARDS = [
  {id: 'easy', label: '쉬움', title: 'PvE 솔로 · 쉬움 모드'},
  {id: 'pve', label: '일반', title: 'PvE 솔로 · 일반 모드'},
  {id: 'hard', label: '하드', title: 'PvE 솔로 · 하드 모드'},
  {id: 'super-hard', label: '슈퍼하드', title: 'PvE 솔로 · 슈퍼하드 모드'},
  {id: 'hell', label: '지옥', title: 'PvE 솔로 · 지옥 모드'},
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

const SCORES_PATH = process.env.NODE_ENV === 'development' ? '/api/scores' : '/scores';

export default function Scoreboard({id, accountId, nickname, difficulty, lastRun}) {
  const [selectedBoard, setBoard] = useState(null);
  const board = selectedBoard ?? (difficulty === 'normal' ? 'pve' : difficulty);
  const mode = board === 'pve' ? 'normal' : board;
  const [state, setState] = useState(null);
  const recentRun = lastRun?.difficulty === mode && (lastRun.recordAccountId ?? null) === accountId ? lastRun : null;
  const refreshKey = recentRun?.id;

  useEffect(() => {
    let alive = true;
    const load = () => axios.get(SCORES_PATH, {params: {board, limit: LIMIT}, withCredentials: true, timeout: 5000})
      .then(r => { if (alive) setState({board, entries: r.data?.entries || []}); })
      .catch(() => { if (alive) setState(previous => ({board, entries: previous?.board === board ? previous.entries : [], error: true})); });
    load();
    // A run that just ended is saved a moment after the lobby opens.
    const again = refreshKey ? setTimeout(load, 1500) : null;
    return () => { alive = false; if (again) clearTimeout(again); };
  }, [board, refreshKey, accountId, nickname]);

  const result = state?.board === board ? state : null;
  const entries = result?.entries ?? [];
  const best = readPersonalBestRun(mode, accountId);
  const isMine = entry => !!entry.isMine || (!!entry.playerId && (entry.playerId === best?.runId || entry.playerId === recentRun?.id));
  const bestInRankings = best && entries.some(entry => isMine(entry) && Number(entry.score) === best.xp);
  const newBest = recentRun?.newPersonalBest && recentRun.xp === best?.xp;
  return <section id={id} className="scoreboard" aria-label="스코어보드">
    <header className="scoreboard-head">
      <h2 data-difficulty={mode}><PixelLeaderboard/><span>Hall of Blades</span></h2>
      <div className="scoreboard-tabs" role="tablist" aria-label="기록 종류">
        {BOARDS.map(b => <button key={b.id} type="button" role="tab" title={b.title}
          aria-selected={board === b.id} data-difficulty={b.id === 'pve' ? 'normal' : b.id}
          className={`scoreboard-tab${board === b.id ? ' scoreboard-tab-on' : ''}`}
          onClick={() => setBoard(b.id)}>{b.label}</button>)}
      </div>
    </header>
    <div className="scoreboard-body">
      <table className="scoreboard-table">
        <thead><tr><th scope="col">#</th><th scope="col">이름</th><th scope="col">점수</th><th scope="col" title="도달한 위협도">위협</th><th scope="col">Lv</th><th scope="col">시간</th></tr></thead>
        <tbody>
          {entries.map((e, i) => <tr key={e.id || `${e.playerId}-${i}`} className={isMine(e) ? 'scoreboard-mine' : undefined}>
            <td className="scoreboard-rank">{i + 1}</td>
            <td title={e.visitedPvp ? `${e.name} (이전 혼합 모드 기록)` : e.name}>
              <div className="scoreboard-player">
                {e.titleId && ACHIEVEMENT_TITLE_MAP[e.titleId] && (
                  <span style={{color: ACHIEVEMENT_TITLE_MAP[e.titleId].color, fontSize: '11px', marginRight: '4px'}}>
                    [{ACHIEVEMENT_TITLE_MAP[e.titleId].name}]
                  </span>
                )}
                <span>{e.name}</span>{isMine(e) && <strong className="scoreboard-you">나</strong>}
              </div>
            </td>
            <td className="scoreboard-score">{Number(e.score || 0).toLocaleString()}</td>
            <td>{e.peakThreat}</td>
            <td>{e.lv}</td>
            <td>{formatDuration(e.durationSec)}</td>
          </tr>)}
        </tbody>
      </table>
      {!entries.length && <p className="scoreboard-empty">{!result ? '불러오는 중…' : result.error ? '기록을 불러오지 못했습니다.' : '아직 순위 기록이 없습니다.'}</p>}
    </div>
    {!bestInRankings && <div className="scoreboard-personal" data-difficulty={mode}>
      <span>개인 최고 기록 {newBest && <strong className="scoreboard-you">새 기록</strong>}</span>
      <strong>{best ? `${best.xp.toLocaleString('ko-KR')} XP` : '기록 없음'}</strong>
    </div>}
  </section>;
}
