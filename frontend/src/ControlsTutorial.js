import React from 'react';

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

export function getTutorialStep(hud) {
  if (!hud) return null;
  const picks = hud.augments?.length || 0;
  if (picks === 0) return 'starter';
  if (picks > 1) return 'complete';
  if (hud.lv > 1) return 'augment';
  if (hud.xp > 0) return 'experience';
  return hud.hasMoved ? 'combat' : 'move';
}

const STEPS = {
  starter: [1, '시작 스킬 고르기'],
  move: [2, '이동하기'],
  combat: [3, '회전하는 검으로 공격하기'],
  experience: [4, '경험치 모으기'],
  augment: [5, '첫 증강 고르기'],
  complete: [null, '튜토리얼 완료'],
};

export default function ControlsTutorial({step, touch, touchMoveMode, spellAuto, onClose}) {
  const moveText = touch
    ? touchMoveMode === 'follow' ? '화면을 누르면 그쪽으로 이동해요.' : '왼쪽 조이스틱을 끌어 움직이세요.'
    : '방향키로 이동하세요.';
  const spellText = spellAuto
    ? '획득한 주문은 자동으로 시전돼요.'
    : touch ? '획득한 주문은 화면 오른쪽 버튼으로 시전해요.' : '획득한 주문은 D·F 키로 시전해요.';
  const text = {
    starter: touch
      ? '카드를 누른 뒤 선택 버튼을 눌러 스킬을 장착하세요. 스킬은 자동으로 시전돼요.'
      : '카드 한 장을 골라 스킬을 장착하세요. 스킬은 자동으로 시전돼요.',
    move: moveText,
    combat: '검이 적에게 닿을 만큼 다가가세요. 적이 떨어뜨린 경험치 조각을 주우세요.',
    experience: '화면의 경험치 막대를 채워 레벨 2에 도달하세요.',
    augment: touch
      ? '마음에 드는 카드를 누른 뒤 선택 버튼을 눌러 능력을 얻으세요.'
      : '마음에 드는 카드를 골라 능력을 얻으세요.',
    complete: spellText,
  };
  const [number, title] = STEPS[step];
  const inPicker = step === 'starter' || step === 'augment';
  return <section className={`run-tutorial${inPicker ? ' run-tutorial-in-picker' : ' run-tutorial-in-arena'}`} aria-label="게임 튜토리얼">
    <div role="status" aria-atomic="true">
      <div className="run-tutorial-heading">
        {number && <span className="run-tutorial-progress">{number}/5</span>}
        <strong>{title}</strong>
      </div>
      <p>{text[step]}</p>
    </div>
    <button type="button" onClick={onClose}>{step === 'complete' ? '닫기' : '건너뛰기'}</button>
  </section>;
}
