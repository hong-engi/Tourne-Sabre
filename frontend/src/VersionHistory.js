import React, {useRef} from 'react';
import {GAME_VERSION} from './version';

const releases = (process.env.REACT_APP_VERSION_HISTORY || '').split(/^## /m).slice(1).map(section => {
  const [title, ...lines] = section.trimEnd().split(/\r?\n/);
  return {title, changes: lines.filter(line => line.startsWith('- ')).map(line => line.slice(2))};
// 미출시 holds the working change log ([단계] tags), not yet meant for players.
}).filter(release => release.title.trim() !== '미출시');

export default function VersionHistory() {
  const dialog = useRef(null);

  return <>
    <footer className="lobby-credits">
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>
        버전 보기{GAME_VERSION && <span>v{GAME_VERSION}</span>}
      </button>
      <span>제작자 <strong>stonegi</strong></span>
    </footer>
    <dialog ref={dialog} className="version-history" aria-labelledby="version-history-title"
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
      <header className="version-history-header">
        <h2 id="version-history-title">버전 기록</h2>
        <form method="dialog"><button type="submit">닫기</button></form>
      </header>
      <div className="version-history-entries">
        {releases.map(({title, changes}) => <section key={title}>
          <h3>{title}</h3>
          <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
        </section>)}
      </div>
    </dialog>
  </>;
}
