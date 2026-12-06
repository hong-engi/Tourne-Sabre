import React, {useEffect, useRef, useState} from 'react';
import {playCoinShower} from './CoinShower';
import {createSecretTracker, DIFFICULTY_SECRET_SEQUENCE, SECRET_COINS} from './secretCode';

export const DIFFICULTY_LABELS = {easy: '쉬움', normal: '일반', hard: '하드', 'super-hard': '슈퍼하드', hell: '지옥'};

const DIFFICULTY_NOTES = {
  easy: '최대 체력이 늘어나며, 증강 두 개를 받고 시작합니다!',
  hard: '내 체력이 줄어들고, 적의 체력이 늘어납니다.',
  'super-hard': '변칙 개체가 더 많이 등장하고, 적이 주는 피해가 늘어나며, 내 공격력이 더 감소합니다.',
  hell: '모든 일반 적이 변칙 개체로 나오고, 적이 주는 피해가 크게 늘며, 내 공격력이 더욱 감소합니다.',
};

// '일반' 설명은 기본 문구 뒤에 농담 한 줄을 붙이고, 말풍선을 새로 띄울 때마다 다른 줄로 바꾼다.
const NORMAL_QUIPS = [
  '칼은 원래 이 정도로 돕니다.',
  '적들도 오늘은 평범하게 출근했습니다.',
  '표준 규격 칼날, 표준 규격 위기.',
  '오늘의 운세: 무난함.',
  '무난하다는 말에 속으면 안 됩니다.',
  '개발자가 가장 많이 쓰러져 본 난이도입니다.',
  '칼날도 돌고, 인생도 돕니다.',
  '쉬움을 누르지 않은 당신, 멋집니다.',
  '간도 딱 이 정도가 맛있습니다.',
  '적의 기분: 보통.',
  '검집은 오늘도 개점휴업입니다.',
  '기사단은 지각보다 빗맞히는 걸 더 싫어합니다.',
  '칼날이 먼저 인사합니다.',
  '적과의 안전거리는 적이 정합니다.',
  '방패는 별매입니다.',
  '보스도 문을 열기 전에는 심호흡을 합니다.',
  '돌다 보면 길도 보이고 어지럽기도 합니다.',
  '전리품이 반짝이면 발걸음도 빨라집니다.',
  '적이 모여 있는 건 회의 중이라서 그렇습니다.',
  '돌진 베기는 늦잠 잔 기사의 출근길입니다.',
  '한 바퀴만 더 돌고 쉰다고 했습니다.',
  '보스는 오늘도 자기 차례만 기다립니다.',
  '오늘도 칼날에 휴무는 없습니다.',
  '갑옷 안에 간식을 숨겨 왔습니다.',
  '기사도 뒤로 걸을 수 있습니다. 자주 씁니다.',
  '체력바는 읽는 법보다 지키는 법이 어렵습니다.',
  '적에게 등을 보이면 먼저 인사하러 옵니다.',
  '랜덤은 공평합니다. 기분은 별개입니다.',
  '전장 청소부가 경험치 조각을 싫어합니다.',
  '칼은 연마했고 각오는 아직입니다.',
  '보스 문 앞에서는 다들 잠깐 조용해집니다.',
  '투구를 쓰면 표정 관리가 쉽습니다.',
  '적의 공격 예고는 정중한 편입니다.',
  '검을 너무 오래 돌리면 수프가 생각납니다.',
  '기사단 체조 첫 동작은 옆으로 피하기입니다.',
  '주문도 자동 시전하면 마법사가 섭섭해합니다.',
  '전장에서는 보석 줍는 사람이 제일 바쁩니다.',
  '기사의 점심시간은 적에게 비밀입니다.',
  '보스의 자기소개는 보통 바닥부터 시작합니다.',
  '칼날을 빌려 달라는 적은 아직 못 봤습니다.',
  '기사단 단체 사진에는 잔상이 찍힙니다.',
  '칼날이 잘 돌아가면 오늘 할 일의 반은 끝났습니다.',
  '보스도 자기가 보스인 걸 알고 있습니다.',
  '멀리서 보면 장관이고 가까이서 보면 장판입니다.',
  '사격수의 인사는 유난히 빠릅니다.',
  '경험치 조각이 주머니에서 서로 부딪힙니다.',
  '갑옷에 주머니를 달아 달라고 건의했습니다.',
  '검집에 넣기 전에 한 바퀴 더 돌렸습니다.',
  '장판 위에서는 발재간을 자랑하기 어렵습니다.',
  '보스전에서 가장 인기 있는 자리는 바닥 표시 밖입니다.',
  '적이 가까이 오면 칼날이 신이 납니다.',
  '퇴각도 발음만 잘하면 작전입니다.',
  '오늘의 추천 각도는 살아남는 쪽입니다.',
  '적의 회의 안건은 대체로 당신입니다.',
  '검이 멈추면 기사도 잠깐 어색합니다.',
  '증강을 고르는 동안에는 고민이 제일 강합니다.',
  '발밑이 반짝여서 기뻤던 적이 한 번은 있습니다.',
  '갑옷이 무거운 날은 기분 탓이길 바랍니다.',
  '코인은 주머니에서 가장 시끄러운 친구입니다.',
  '칼날이 지나간 자리에 박수를 부탁합니다.',
  '레벨업할 때마다 기사의 어깨가 올라갑니다.',
  '말풍선을 오래 읽어도 검은 어지러워하지 않습니다.',
  '적이 달려오면 반가운 척할 시간이 없습니다.',
  '기사는 검을 뽑고, 마법사는 주문을 외우고, 보스는 기다립니다.',
  '보스의 출근 도장은 보통 바닥에 찍힙니다.',
  '단체로 오는 적은 길을 잃지 않습니다.',
  '지옥 쪽에서 따뜻한 바람이 불어옵니다.',
  '초보 기사의 첫 일기는 대부분 달리기로 시작합니다.',
  '검이 한 말을 방패가 전해 들었습니다.',
  '칼날 끝에는 개인 공간이 있습니다.',
  '장화 끈은 입장 전에 묶습니다.',
  '보스 방에서는 노크할 타이밍이 늘 애매합니다.',
  '적이 포위하면 인기 투표라고 생각해 봅니다.',
  '반짝이는 걸 줍다 보면 어디로 가던 중인지 잊습니다.',
  '칼날은 돌고 심장은 뜁니다. 업무 분담입니다.',
  '오늘은 냉정하게 싸우기로 했습니다. 첫 피격 전까지는요.',
  '기사단 구내식당은 빙글빙글 도는 음식을 내놓습니다.',
  '사격수는 거리를 두는 편이 편하다고 합니다.',
  '연습 때는 정말 잘 피했습니다.',
  '보스의 일정표에는 쉬는 시간이 없습니다.',
  '장판을 피하고 나면 원래 어디로 가려 했는지 생각납니다.',
  '적도 나름 최선을 다하고 있습니다. 꽤 티가 납니다.',
  '칼을 돌리는 동안 손을 흔들기 어렵습니다.',
  '오늘의 목표는 오늘도 살아 돌아오는 겁니다.',
  '검날에 묻은 먼지를 털다가 한 바퀴 더 돌았습니다.',
  '기사단은 우회도 지름길로 쳐 줍니다.',
  '황금 개체는 퇴근이 빠릅니다.',
  '투구 안에서는 혼잣말이 더 크게 들립니다.',
  '장화가 바쁜 날은 검집도 바쁩니다.',
  '장판은 자리를 잡자마자 찾아오는 손님입니다.',
  '보석 때문에 방향을 튼 건 보석만 알고 있습니다.',
  '검이 빙글 돌면 먼지도 비켜 줍니다.',
  '칼질은 열심히 했고 명중은 검에게 물어보세요.',
  '적에게 차례를 지켜 달라는 건 어려운 부탁입니다.',
  '보스 방에 도착해서야 오늘 운동량을 확인합니다.',
  '기사는 오늘도 빈자리를 찾아 달립니다.',
  '위협도가 오르는 소리에 자세를 고쳐 잡습니다.',
  '위급할 땐 칼끝보다 발끝이 먼저입니다.',
  '검을 닦으니 오늘 놓친 보석이 떠오릅니다.',
  `기사단 금고 암호가 난이도 버튼에 새겨져 있습니다. ${DIFFICULTY_SECRET_SEQUENCE.map(value => DIFFICULTY_LABELS[value]).join(' → ')}, 코인 ${SECRET_COINS}개.`,
];
function pickNormalQuip(previous) {
  const pool = NORMAL_QUIPS.filter(quip => quip !== previous);
  return pool[Math.floor(Math.random() * pool.length)];
}

// 난이도 설명은 마우스를 올리면 말풍선으로 뜨고, 터치에서는 누를 때 고르면서 띄운 뒤 바깥을 누르면 닫는다.
export function DifficultySelector({difficulty, onChange, disabled = false}) {
  const root = useRef(null);
  const pointerType = useRef('mouse');
  const [hovered, setHovered] = useState(null);
  const [tapped, setTapped] = useState(null);
  useEffect(() => {
    if (!tapped) return undefined;
    const close = event => { if (!root.current || !root.current.contains(event.target)) setTapped(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [tapped]);
  const shown = hovered || tapped;
  const quip = useRef(null);
  const quipFor = useRef(null);
  const secretTracker = useRef(null);
  if (!secretTracker.current) secretTracker.current = createSecretTracker(Date.now, DIFFICULTY_SECRET_SEQUENCE);
  if (shown !== quipFor.current) {
    quipFor.current = shown;
    if (shown === 'normal') quip.current = pickNormalQuip(quip.current);
  }
  return <div ref={root} className="lobby-difficulty">
    <div className="settings-segment" role="radiogroup" aria-label="난이도">
      {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => {
        const note = value === 'normal' ? `기본 난이도입니다. ${quip.current || NORMAL_QUIPS[0]}` : DIFFICULTY_NOTES[value];
        return <span key={value} className="lobby-difficulty-item">
          <button type="button" role="radio" aria-checked={difficulty === value} disabled={disabled}
            data-difficulty={value}
            aria-describedby={note && shown === value ? `difficulty-note-${value}` : undefined}
            className={`settings-option${difficulty === value ? ' settings-option-on' : ''}`}
            onPointerDown={event => { pointerType.current = event.pointerType; }}
            onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(value); }}
            onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(current => current === value ? null : current); }}
            onClick={() => {
              onChange(value);
              if (secretTracker.current(value)) playCoinShower(SECRET_COINS);
              setTapped(pointerType.current === 'mouse' ? null : value);
              pointerType.current = 'mouse';
            }}>{label}</button>
          {note && shown === value &&
            <span id={`difficulty-note-${value}`} role="tooltip" className="lobby-difficulty-note" data-difficulty={value}>{note}</span>}
        </span>;
      })}
    </div>
  </div>;
}

// 8x8 pixel gear, drawn like the tooltip clock so it stays crisp.
const GEAR = [
  '...##...',
  '.#.##.#.',
  '..####..',
  '####.###',
  '###.####',
  '..####..',
  '.#.##.#.',
  '...##...',
];
function PixelGear() {
  const rects = [];
  GEAR.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1"/>); }));
  return <svg className="settings-gear" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">{rects}</svg>;
}

export function SettingsButton({onClick, expanded}) {
  return <button type="button" className="settings-button lobby-dock-button" aria-expanded={expanded} onClick={onClick}>
    <PixelGear/><span>설정</span>
  </button>;
}

export function SpellAutoToggle({enabled, onChange}) {
  if (!onChange) return null;
  return <button type="button" className={`setting-toggle${enabled ? ' setting-on' : ''}`}
    data-secret="spell" role="switch" aria-checked={enabled} onClick={() => onChange(!enabled)}>
    <span className="setting-switch" aria-hidden="true"><span/></span>
    <strong>주문도 자동 시전</strong>
  </button>;
}

export function TouchMoveSelector({mode, onChange}) {
  if (!onChange) return null;
  return <div className="settings-row">
    <span className="settings-label" id="settings-touch-move-label">터치 이동</span>
    <div className="settings-segment" role="radiogroup" aria-labelledby="settings-touch-move-label">
      {[['joystick', '조이스틱'], ['follow', '터치 위치']].map(([value, label]) =>
        <button key={value} type="button" role="radio" aria-checked={mode === value}
          className={`settings-option${mode === value ? ' settings-option-on' : ''}`}
          onClick={() => onChange(value)}>{label}</button>)}
    </div>
  </div>;
}

const MODE_RECOMMENDATIONS = {
  lowSpec: {
    title: '저사양 모드 추천',
    message: '플레이 중 화면이 자주 끊겼어요. 저사양 모드로 화면을 그리는 부담을 줄일까요?',
  },
};

export function ModeRecommendation({kind, onEnable, onSkip}) {
  const recommendation = MODE_RECOMMENDATIONS[kind];
  if (!recommendation) return null;
  return <section id={`mode-recommendation-${kind}`} className={`mode-recommendation mode-recommendation-${kind}`} aria-label={recommendation.title}>
    <p>{recommendation.message}</p>
    <div className="mode-recommendation-actions">
      <button type="button" onClick={onEnable}>저사양 모드 켜기</button>
      <button type="button" className="mode-recommendation-skip" onClick={onSkip}>건너뛰기</button>
    </div>
  </section>;
}

export default function SettingsMenu({onBack, nickname, onNicknameChange, lowSpec = false, onLowSpecChange, controlMode, onControlModeChange, touchMoveMode = 'joystick', onTouchMoveModeChange, spellAuto, onSpellAutoChange, recommendations = [], onDismissRecommendation, tutorialAction}) {
  const [nicknameDraft, setNicknameDraft] = useState(nickname);
  const trimmedNickname = nicknameDraft?.trim();
  const recommended = new Set(recommendations);
  const tracker = useRef(null);
  if (!tracker.current) tracker.current = createSecretTracker();
  const watchSecret = e => {
    const button = e.target.closest && e.target.closest('button');
    if (!button) return;
    if (tracker.current(button.dataset.secret || '')) {
      playCoinShower(SECRET_COINS);
    }
  };

  return <div className="lobby-settings" onClickCapture={watchSecret}>
    <header className="lobby-settings-header">
      <h1 className="settings-title">설정</h1>
      <button type="button" className="settings-button lobby-settings-back"
        aria-label="뒤로가기" onClick={onBack}>
        <svg viewBox="0 0 8 8" width="24" height="24" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M3 1h1v2h4v2H4v2H3V6H2V5H1V3h1V2h1z"/>
        </svg>
      </button>
    </header>
    {recommendations.map(kind => <ModeRecommendation key={kind} kind={kind}
      onEnable={() => {
        if (kind === 'lowSpec') onLowSpecChange?.(true);
        onDismissRecommendation?.(kind);
      }}
      onSkip={() => onDismissRecommendation?.(kind)}/>) }
    {onNicknameChange && <form className="settings-nickname" onSubmit={event => {
      event.preventDefault();
      if (!trimmedNickname || trimmedNickname === nickname) return;
      onNicknameChange(trimmedNickname);
      setNicknameDraft(trimmedNickname);
    }}>
      <label className="settings-label" htmlFor="player-name">닉네임</label>
      <div className="settings-nickname-controls">
        <input id="player-name" maxLength={18} value={nicknameDraft} onChange={event => setNicknameDraft(event.target.value)} autoComplete="off"/>
        <button type="submit" className="settings-option" disabled={!trimmedNickname || trimmedNickname === nickname}>저장</button>
      </div>
    </form>}
    {onLowSpecChange && <button type="button" className={`setting-toggle${lowSpec ? ' setting-on' : ''}${recommended.has('lowSpec') ? ' settings-recommended' : ''}`}
      data-secret="low" role="switch" aria-checked={lowSpec} aria-describedby={recommended.has('lowSpec') ? 'mode-recommendation-lowSpec' : undefined}
      onClick={() => {
        onLowSpecChange(recommended.has('lowSpec') ? true : !lowSpec);
        if (recommended.has('lowSpec')) onDismissRecommendation?.('lowSpec');
      }}>
      <span className="setting-switch" aria-hidden="true"><span/></span>
      <strong>저사양 모드{recommended.has('lowSpec') && <span className="settings-recommendation-tag">추천</span>}</strong>
    </button>}
    <SpellAutoToggle enabled={spellAuto} onChange={onSpellAutoChange}/>
    <div className="settings-row">
      <span className="settings-label" id="settings-control-label">조작 방식</span>
      <div className="settings-segment" role="radiogroup" aria-labelledby="settings-control-label">
        {[['keyboard', '키보드'], ['touch', '터치']].map(([value, label]) =>
          <button key={value} type="button" role="radio" aria-checked={controlMode === value}
            className={`settings-option${controlMode === value ? ' settings-option-on' : ''}`}
            onClick={() => onControlModeChange(value)}>{label}</button>)}
      </div>
    </div>
    {controlMode === 'touch' && <TouchMoveSelector mode={touchMoveMode} onChange={onTouchMoveModeChange}/>}
    {tutorialAction}
  </div>;
}
