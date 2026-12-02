import React, {useEffect, useRef, useState} from 'react';

// First-run controls tutorial. Shown once per browser; the cookie (and
// localStorage as a backup) remembers that the player has seen it.
const COOKIE = 'ts_controls_tutorial';

export function tutorialSeen() {
  try {
    if (typeof document !== 'undefined' && document.cookie.split('; ').some(c => c === `${COOKIE}=1`)) return true;
    return window.localStorage.getItem(COOKIE) === '1';
  } catch (e) { return false; }
}

export function markTutorialSeen() {
  try { document.cookie = `${COOKIE}=1; max-age=31536000; path=/; SameSite=Lax`; } catch (e) { /* ignore */ }
  try { window.localStorage.setItem(COOKIE, '1'); } catch (e) { /* ignore */ }
}

const ARROWS = {ArrowUp: '↑', ArrowLeft: '←', ArrowDown: '↓', ArrowRight: '→'};
const SPELL_KEYS = ['KeyD', 'KeyF'];

function Keycap({code, label, pressed, wide}) {
  return <span className={`keycap${pressed[code] ? ' keycap-down' : ''}${wide ? ' keycap-wide' : ''}`} data-code={code}>{label}</span>;
}

// The game waits behind this card; only 확인 closes it. Keys still light up the keycaps.
export default function ControlsTutorial({touch, spellAuto, onClose}) {
  const [pressed, setPressed] = useState({});
  const [done, setDone] = useState({move: false, skill: false});

  useEffect(() => {
    if (touch) return undefined;
    const down = e => {
      const code = e.code || e.key;
      if (!ARROWS[code] && !SPELL_KEYS.includes(code)) return;
      setPressed(p => ({...p, [code]: true}));
      setDone(d => ARROWS[code] ? {...d, move: true} : {...d, skill: true});
    };
    const up = e => { const code = e.code || e.key; setPressed(p => (p[code] ? {...p, [code]: false} : p)); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [touch]);

  const okRef = useRef(null);
  useEffect(() => { if (okRef.current) okRef.current.focus(); }, []);

  return <div className="controls-tutorial" role="dialog" aria-label="조작 방법">
    <div className="controls-tutorial-title">조작 방법</div>
    {touch ? <>
      <div className={`controls-tutorial-row${done.move ? ' is-done' : ''}`}>
        <span className="tutorial-joystick" aria-hidden="true"><span/></span>
        <span className="controls-tutorial-text">왼쪽 조이스틱을 끌어서 이동</span>
      </div>
      <div className="controls-tutorial-row">
        {!spellAuto && <span className="tutorial-buttons" aria-hidden="true"><span className="tutorial-button-spell"/><span className="tutorial-button-spell"/></span>}
        <span className="controls-tutorial-text">{spellAuto ? '스킬·주문은 자동 시전' : '오른쪽 버튼을 눌러 주문 사용 · 스킬은 자동 시전'}</span>
      </div>
    </> : <>
      <div className={`controls-tutorial-row${done.move ? ' is-done' : ''}`}>
        <span className="keycap-arrows" aria-label="방향키">
          <span className="keycap-arrows-top"><Keycap code="ArrowUp" label="↑" pressed={pressed}/></span>
          <span><Keycap code="ArrowLeft" label="←" pressed={pressed}/><Keycap code="ArrowDown" label="↓" pressed={pressed}/><Keycap code="ArrowRight" label="→" pressed={pressed}/></span>
        </span>
        <span className="controls-tutorial-text">방향키로 이동</span>
      </div>
      {spellAuto ? <div className="controls-tutorial-row">
        <span className="controls-tutorial-text">스킬·주문은 자동 시전</span>
      </div> : <div className={`controls-tutorial-row${done.skill ? ' is-done' : ''}`}>
        <span className="keycap-group" aria-label="D F">
          {SPELL_KEYS.map(c => <Keycap key={c} code={c} label={c.slice(3)} pressed={pressed}/>)}
        </span>
        <span className="controls-tutorial-text">D·F 주문 사용 · 스킬은 자동 시전</span>
      </div>}
    </>}
    <div className="controls-tutorial-confirm">
      <button type="button" ref={okRef} className="controls-tutorial-ok" onClick={onClose}>확인</button>
      <span className="controls-tutorial-spark" aria-hidden="true"/>
      <span className="controls-tutorial-hand" aria-hidden="true"/>
    </div>
  </div>;
}
