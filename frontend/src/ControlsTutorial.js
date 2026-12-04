import React, {useEffect, useRef} from 'react';
import DescriptionText from './DescriptionText';

const {AUGMENTS, SKILLS, SPELLS, TIERS, TIER_ODDS, offerCount} = require('./gameRules');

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

const LESSONS = [
  {name: '찌르기', def: SKILLS.find(s => s.id === 'thrust')},
  {name: '역회전 베기', def: SKILLS.find(s => s.id === 'reverse')},
  {name: '점화', def: SPELLS.find(s => s.id === 'ignite')},
  {name: '사방 검풍', def: AUGMENTS.find(a => a.id === 'reverseWindBlade')},
  {name: '회전목마', def: AUGMENTS.find(a => a.id === 'merryGoRound')},
];
const TIER_DETAILS = [
  '가장 자주 등장합니다. 능력치를 올리거나 기존 능력에 효과를 더합니다.',
  '실버보다 드뭅니다. 사방 검풍처럼 기존 스킬에 새 공격을 더하는 증강이 있습니다.',
  '골드보다 드뭅니다. 새 능력을 열거나 여러 효과를 엮는 증강이 있습니다.',
  '가장 드문 등급입니다. 회전목마처럼 스킬의 동작 자체를 바꾸는 증강이 있습니다.',
];
const CAROUSEL_COMBO = '한 번의 역회전 베기로 사방 검풍이 네 방향으로 한 번 뻗고, 회전목마로 연속 베기가 이어집니다. 검풍은 멀리 있는 적을, 연속 베기는 가까이 있는 적을 공격합니다.';

export function getTutorialStep(hud) {
  if (!hud) return null;
  const picks = hud.augments?.length || 0;
  if (hud.tutorialComplete) return 'complete';
  if (hud.augmentMenuOpen && picks < LESSONS.length && picks < offerCount(hud.lv, hud.bonusAugments)) return 'pick';
  if (!picks) return null;
  if (picks === 1 && !hud.hasMoved && !hud.tutorialCast) return 'move';
  return 'practice';
}

export function TutorialComplete({onChoose, busy, error}) {
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current?.focus();
    return () => previous?.focus();
  }, []);
  const trapTab = event => {
    if (event.key !== 'Tab') return;
    const buttons = dialog.current.querySelectorAll('button:enabled');
    const edge = buttons[event.shiftKey ? 0 : buttons.length - 1];
    if (!edge || document.activeElement === edge || document.activeElement === dialog.current) {
      event.preventDefault();
      buttons[event.shiftKey ? buttons.length - 1 : 0]?.focus();
    }
  };
  return <div className="augment-overlay tutorial-complete-overlay">
    <section ref={dialog} tabIndex={-1} className="augment-panel tutorial-complete" role="dialog" aria-modal="true"
      aria-labelledby="tutorial-complete-title" onKeyDown={trapTab}>
      <h2 id="tutorial-complete-title">튜토리얼 완료</h2>
      <p>5레벨에 도달했습니다. 지금까지 얻은 스킬과 증강으로 이어서 플레이하거나 1레벨부터 새 게임을 시작할 수 있습니다.</p>
      <p>이 튜토리얼에서 이어서 플레이한 결과도 순위표와 플레이 기록에 반영되지 않습니다.</p>
      {error && <p role="alert">{error}</p>}
      <div className="tutorial-complete-actions">
        <button type="button" disabled={busy} onClick={() => onChoose(false)}>이어서 플레이</button>
        <button type="button" disabled={busy} onClick={() => onChoose(true)}>처음부터 다시 시작</button>
      </div>
    </section>
  </div>;
}

export default function ControlsTutorial({step, picks, cast, revived, touch, touchMoveMode, spellAuto}) {
  const inPicker = step === 'pick';
  const index = inPicker ? picks : picks - 1;
  const {name, def} = LESSONS[index];
  const demonstrated = !inPicker && cast === picks;
  const moveText = touch
    ? touchMoveMode === 'follow' ? '화면을 누르면 그쪽으로 이동해요.' : '왼쪽 조이스틱을 끌어 움직이세요.'
    : '방향키로 이동하세요.';
  const ignite = spellAuto ? '점화는 자동으로 시전됩니다.'
    : touch ? '오른쪽 주문 버튼을 눌러 점화를 시전하세요.' : 'D 키를 눌러 점화를 시전하세요.';
  const practice = [
    '적에게 다가가면 찌르기가 자동으로 발동합니다.',
    '적에게 다가가 역회전 베기를 발동시키세요.',
    ignite,
    '적에게 다가가 역회전 베기를 발동시키고 네 방향으로 뻗는 검풍을 확인하세요.',
    '적에게 다가가 역회전 베기를 발동시키고 두 증강이 함께 작동하는 모습을 확인하세요.',
  ];
  const next = ['2레벨', '3레벨', '4레벨', '5레벨'][index];
  const title = inPicker ? (picks === 0 ? '시작 스킬 고르기' : ['첫 번째', '두 번째', '세 번째', '네 번째'][picks - 1] + ' 증강 고르기')
    : step === 'move' ? '이동하기'
    : demonstrated ? name + ' 발동' : name + ' 써 보기';

  return <section className={`run-tutorial${inPicker ? ' run-tutorial-in-picker' : ' run-tutorial-in-arena'}`} aria-label="게임 튜토리얼">
    <div role="status" aria-atomic="true">
      <div className="run-tutorial-heading">
        <strong>{title}</strong>
        <span className="run-tutorial-progress">목표 5레벨</span>
      </div>
      {revived && <p>체력을 회복했습니다. 레벨과 능력을 유지한 채 계속 플레이하세요.</p>}
      {inPicker && <p>{name} 카드를 {touch ? '누르고 선택 버튼을 누르세요.' : '선택하세요.'}</p>}
      {inPicker && index === 0 && <p>튜토리얼에서는 쓰러져도 같은 자리에서 체력을 회복하고 이어서 플레이합니다.</p>}
      {inPicker && index === 4 && <>
        <p>일반 게임의 레벨 보상은 네 등급을 추첨합니다. 아래 수치는 보정 전 기본 확률입니다.</p>
        <dl className="tutorial-tiers">
          {TIERS.map((tier, i) => <div key={tier.id}>
            <dt style={{color: tier.color}}>{tier.name}</dt>
            <dd>{TIER_ODDS[tier.id]}% · {TIER_DETAILS[i]}</dd>
          </div>)}
        </dl>
        <p>초반에는 높은 등급이 덜 나오고, 골드·프리즘·초월은 해당 등급이 연속으로 나오지 않으면 등장 확률이 올라갑니다.</p>
        <p>{CAROUSEL_COMBO}</p>
      </>}
      {!inPicker && step === 'move' && <p>{moveText}</p>}
      {!inPicker && !demonstrated && <p>{practice[index]}</p>}
      {demonstrated && <>
        <p><DescriptionText text={def.description}/></p>
        {index === 4 && <p>{CAROUSEL_COMBO}</p>}
      </>}
      {!inPicker && next && <p>적이 떨어뜨린 경험치 조각을 주워 {next}에 도달하세요.</p>}
    </div>
  </section>;
}
