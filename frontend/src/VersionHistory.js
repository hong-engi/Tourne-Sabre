import React, {useRef} from 'react';
import {GAME_VERSION, RELEASES} from './version';

export default function VersionHistory() {
  const dialog = useRef(null);

  return <>
    <footer className="lobby-credits">
      <button type="button" aria-haspopup="dialog" aria-label={`v${GAME_VERSION} 버전 기록`} onClick={() => dialog.current.showModal()}>
        v{GAME_VERSION}
      </button>
    </footer>
    <dialog ref={dialog} className="version-history" aria-labelledby="version-history-title"
      onKeyDown={event => { if (event.key === 'Escape') event.stopPropagation(); }}>
      <header className="version-history-header">
        <h2 id="version-history-title">버전 기록</h2>
        <form method="dialog"><button type="submit">닫기</button></form>
      </header>
      <div className="version-history-entries" role="region" aria-label="변경 내역" tabIndex={0}>
        {RELEASES.map(({version, changes}) => <section key={version}>
          <h3>v{version}</h3>
          <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
        </section>)}
      </div>
      <footer className="version-history-creator">제작자 <strong>stonegi</strong></footer>
    </dialog>
  </>;
}
