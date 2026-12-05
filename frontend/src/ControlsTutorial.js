import React, {useEffect, useRef, useState} from 'react';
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
const TYPING_STEP_MS = 16;
let typingClock = {key: null, start: 0};

function TutorialSpeech({speechKey, title, typing, children}) {
  const [finished, setFinished] = useState(false);
  // A remount (pause menu, grant notice) must resume the typing, not blank already shown glyphs.
  const [elapsed] = useState(() => {
    const now = Date.now();
    if (typingClock.key !== speechKey) typingClock = {key: speechKey, start: now};
    return now - typingClock.start;
  });
  let delay = -elapsed;
  const typeLines = lines => React.Children.map(lines, line => {
    if (React.isValidElement(line)) {
      return React.cloneElement(line, undefined, typeLines(line.props.children));
    }
    if (typeof line !== 'string') return line;
    return Array.from(line, (character, index) => {
      delay += TYPING_STEP_MS;
      return <span key={index} className="tutorial-typed-char" style={{'--tutorial-typing-delay': `${delay}ms`}}>{character}</span>;
    });
  });
  const lines = typing && !finished ? typeLines(children) : children;
  return <div className="run-tutorial-bubble" role="status" aria-atomic="true">
    <div className="run-tutorial-heading"><strong>{title}</strong></div>
    {lines}
    {typing && !finished && <span className="tutorial-typed-end" aria-hidden="true" style={{'--tutorial-typing-delay': `${delay + 1}ms`}}
      onAnimationEnd={() => setFinished(true)}/>}
  </div>;
}

export function AbilityPreviewTutorial({ability}) {
  return <div className="run-tutorial">
    <span className="run-tutorial-portrait" aria-hidden="true"/>
    <TutorialSpeech speechKey={`${ability.id}-preview`} title={ability.name} typing>
      <p>{ability.id === 'ignite'
        ? '점화를 쓰면 잠시 검에 불이 붙어요. 불붙은 검에 맞은 적은 타는 동안 계속 피해를 받아요.'
        : '검을 반대 방향으로 한 바퀴 휘둘러 더 큰 피해를 주고, 맞은 적을 밀쳐내는 스킬이에요.'}</p>
    </TutorialSpeech>
  </div>;
}

export function getTutorialStep(hud) {
  if (!hud) return null;
  const picks = hud.augments?.length || 0;
  if (hud.tutorialComplete) return 'complete';
  if (hud.augmentMenuOpen && picks < LESSONS.length && picks < offerCount(hud.lv, hud.bonusAugments)) return 'pick';
  if (hud.tutorialPhase) return hud.tutorialPhase;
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

export default function ControlsTutorial({step, picks, cast, touch, touchMoveMode, spellAuto, requiredPick, result, confirmPending, onConfirm, pickerStage, onPickerContinue}) {
  const inPicker = step === 'pick';
  const index = Math.max(0, Math.min(LESSONS.length - 1, inPicker ? picks : picks - 1));
  const {name, def} = LESSONS[index];
  const reverseBundle = requiredPick === 'cyclone';
  const igniteAugment = requiredPick === 'emberBloom' || requiredPick === 'igniteSpread'
    ? AUGMENTS.find(a => a.id === requiredPick) : null;
  const igniteTier = igniteAugment && TIERS.find(tier => tier.id === igniteAugment.tier);
  const inspectingSkill = pickerStage === 'skill';
  const explainingAugment = pickerStage === 'augments' || pickerStage === 'cyclone';
  const selectionName = reverseBundle || (index === 1 && pickerStage === 'select') ? '회오리 베기' : igniteAugment?.name || name;
  const demonstrated = !inPicker && cast === picks;
  const moveText = touch
    ? touchMoveMode === 'follow' ? '가고 싶은 방향의 화면을 꾹 눌러 보세요.' : '왼쪽 조이스틱을 원하는 방향으로 밀어 보세요.'
    : '방향키로 이동하세요.';
  const ignite = spellAuto ? '적에게 다가가면 점화가 자동으로 발동해요.'
    : touch ? '오른쪽 주문 버튼을 눌러 점화를 시전하세요.' : 'D 키를 눌러 점화를 시전하세요.';
  const reverse = '적에게 다가가 역회전 베기를 발동시켜 보세요.';
  const lessonTitles = ['첫 스킬 배우기', '스킬과 증강 알아보기', '첫 주문 배우기', '스킬 강화하기', '두 증강 함께 쓰기'];
  const phaseTitles = {
    intro: '회전하는 검', move: '이동하기', marker: '표식으로 이동하기', target: '연습용 표적', targetPractice: '표적 맞히기', basic: '기본 공격', thrust: '찌르기 써 보기',
    basicKill: '기본 공격으로 첫 처치',
    kill: '첫 처치', pickup: '경험치 줍기', level: '레벨 올리기', reverse: '역회전 베기 써 보기',
    ignite: '점화 써 보기', igniteSpread: '점화 전염 확인', wind: '사방 검풍 확인', carousel: '회전목마 확인',
  };
  const levelTargets = ['2레벨', '3레벨', '4레벨', '5레벨'];
  const levelTarget = levelTargets[Math.max(0, Math.min(levelTargets.length - 1, picks - 1))];
  const phaseCopy = {
    intro: <>캐릭터 주위를 도는 검이 기본 공격이에요. 검이 닿으면 자동으로 타격해요.</>,
    move: moveText,
    marker: <>초록색 표식으로 이동해 보세요.</>,
    target: <>초록색 표식에 서서 회전하는 검으로 표적을 맞혀 보세요.</>,
    targetPractice: <>빙글빙글 돌아가며 표식에 서서 표적을 맞춰 보세요.</>,
    basic: <>회전하는 검이 적을 맞히도록 가까이 다가가 보세요.</>,
    basicKill: <>계속 적에게 검을 맞혀 쓰러뜨려 보세요.</>,
    thrust: <>적에게 다가가 보세요. 찌르기가 자동으로 발동해 검을 앞으로 내질러요.</>,
    kill: <>회전하는 검과 찌르기로 적을 쓰러뜨려 보세요.</>,
    pickup: <>적이 떨어뜨린 경험치 조각에 다가가 주워 보세요.</>,
    level: <>{levelTarget}에 도달할 때까지 경험치 조각을 모아 보세요.</>,
    reverse,
    ignite,
    igniteSpread: <>불붙은 검으로 모여 있는 적을 맞혀 보세요. 불이 꺼지면 다시 점화해 보세요.</>,
    wind: reverse,
    carousel: reverse,
  };
  const practice = [reverse, ignite, reverse, reverse];
  const title = inPicker ? lessonTitles[index] : phaseTitles[step] || (demonstrated ? name + ' 발동' : name + ' 써 보기');

  const speechKey = `${step}:${index}:${pickerStage || ''}`;

  useEffect(() => {
    if (inPicker || !confirmPending || !onConfirm) return;
    const confirmOnEnter = event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) onConfirm();
    };
    window.addEventListener('keydown', confirmOnEnter);
    return () => window.removeEventListener('keydown', confirmOnEnter);
  }, [inPicker, confirmPending, onConfirm]);

  return <section className={`run-tutorial${inPicker ? '' : ' run-tutorial-in-arena'}`} aria-label="게임 튜토리얼">
    <span className="run-tutorial-portrait" aria-hidden="true"/>
    <TutorialSpeech key={speechKey} speechKey={speechKey} title={title} typing={inPicker && index < 4}>
      {!inPicker && result && <p>{result}</p>}
      {step === 'pickup' && confirmPending && <p>조각을 모으면 <strong>경험치 바</strong>가 차요. 바가 가득 차면 레벨이 오르고 증강을 고를 수 있어요.</p>}
      {!inPicker && phaseCopy[step] && !result && <p>{phaseCopy[step]}</p>}
      {!inPicker && step === 'practice' && !demonstrated && <p>{practice[index - 1]}</p>}
      {!inPicker && step === 'practice' && demonstrated && <p><DescriptionText text={def.description}/></p>}
      {inPicker && inspectingSkill && <p><strong>{name}</strong> 아이콘을 {touch ? '눌러' : '클릭해'} 보세요.</p>}
      {inPicker && index === 1 && (!pickerStage || pickerStage === 'augments') && <p><strong>증강</strong>은 이번 판에서 검이나 스킬을 강화해 주는 효과예요.</p>}
      {inPicker && pickerStage === 'cyclone' && <p><strong>회오리 베기</strong>를 얻으면 역회전할 때 검이 길어지고 더 큰 피해를 줘요.</p>}
      {inPicker && index === 1 && (pickerStage === 'select' || (reverseBundle && !pickerStage)) && <p>이 카드를 고르면 <strong>역회전 베기</strong> 스킬과 <strong>회오리 베기</strong> 증강을 같이 얻어요.</p>}
      {inPicker && index === 2 && !inspectingSkill && igniteAugment && <>
        {igniteAugment.id === 'emberBloom' && <p><strong>잿불 꽃</strong>을 얻으면 점화를 쓸 때 바로 주변에 불꽃이 터져 적을 불태워요.</p>}
        <p>이 카드를 고르면 <strong>점화</strong> 주문과 {igniteTier?.name} 증강 <strong>{igniteAugment.name}</strong>을 함께 얻어요.</p>
      </>}
      {inPicker && index === 4 && <>
        <details className="tutorial-tiers-details">
          <summary>증강 등급과 확률 보기</summary>
          <p>일반 게임의 레벨 보상은 네 등급을 추첨합니다. 아래 수치는 보정 전 기본 확률입니다.</p>
          <dl className="tutorial-tiers">
            {TIERS.map((tier, i) => <div key={tier.id}>
              <dt style={{color: tier.color}}>{tier.name}</dt>
              <dd>{TIER_ODDS[tier.id]}% · {TIER_DETAILS[i]}</dd>
            </div>)}
          </dl>
        </details>
      </>}
      {inPicker && !inspectingSkill && !explainingAugment && <p>{selectionName} 카드를 {touch ? '누르고 선택 버튼을 누르세요.' : '선택하세요.'}</p>}
    </TutorialSpeech>
    {inPicker && explainingAugment && <button type="button" className="run-tutorial-confirm" aria-keyshortcuts="Enter" onClick={onPickerContinue}>
      다음{!touch && <kbd aria-hidden="true">Enter</kbd>}
    </button>}
    {!inPicker && confirmPending && <button type="button" className="run-tutorial-confirm" aria-keyshortcuts="Enter" onClick={onConfirm}>
      확인{!touch && <kbd aria-hidden="true">Enter</kbd>}
    </button>}
  </section>;
}
