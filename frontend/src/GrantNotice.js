import React, {useEffect, useRef, useState} from 'react';
import {AugmentCard} from './AugmentPicker';
import './grant-notice.css';
const rules = require('./gameRules');

const ARM_MS = 350;
const lookup = id => rules.AUGMENTS.find(a => a.id === id);

// Reveal panel for augments the server granted as a side effect of a pick (hud.lastAugmentGrant).
// Dismiss with click, tap, Enter, Space or Esc; the picker stays hidden until then.
export default function GrantNotice({grant, owned = [], augmentProgress, lostAugments, onDismiss}) {
  const panel = useRef(null);
  const [armed, setArmed] = useState(false);
  const added = (grant.added || []).map(lookup).filter(Boolean);
  const replaced = (grant.replaced || []).map(lookup).filter(Boolean);
  const source = lookup(grant.source);
  useEffect(() => {
    const t = setTimeout(() => setArmed(true), ARM_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const old = document.activeElement;
    panel.current?.focus();
    return () => old?.focus?.();
  }, []);
  if (!added.length && !replaced.length) return null;
  const dismiss = () => { if (armed) onDismiss(); };
  const onKeyDown = e => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
    }
  };
  return (
    <div className="augment-overlay grant-notice" onClick={dismiss}>
      <section ref={panel} tabIndex={-1} className={`augment-panel grant-notice-panel${armed ? ' grant-armed' : ''}`}
        role="dialog" aria-modal="true" aria-labelledby="grant-title" onKeyDown={onKeyDown}>
        <header className="augment-header">
          <div>
            <h2 id="grant-title">획득한 증강</h2>
            <p>{source ? `${source.name}으로 얻었어요` : '증강을 얻었어요'}</p>
          </div>
        </header>
        <div className="augment-offer grant-notice-cards">
          {added.map((a, i) => (
            <div key={`${a.id}-${i}`} className="augment-choice" style={{'--augment-choice-index': i}}>
              <AugmentCard augment={a} owned={owned} augmentProgress={augmentProgress} lostAugments={lostAugments} showTier />
            </div>
          ))}
        </div>
        {replaced.length > 0 && (
          <p className="grant-notice-replaced">교체됨: {replaced.map(a => a.name).join(', ')}</p>
        )}
        <p className="grant-notice-hint" role="status">{armed ? '아무 곳이나 누르거나 Enter를 눌러 계속' : ' '}</p>
      </section>
    </div>
  );
}
