import React, {useEffect, useState} from 'react';
import {TutorialSpeech, TutorialContinueButton} from './ControlsTutorial';

const STORAGE_KEY = 'ts_meta_tree_tutorial';
export const META_TUTORIAL_NODE = 'unlock_diff_easy';

function metaTutorialSeen() {
  try { return window.localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
}

function markMetaTutorialSeen() {
  try { window.localStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* ignore */ }
}

// First visit to 성흔: greet, guide the free '쉬움 모드 개방' star, then explain how the rest grows.
export function useMetaTreeTutorial(easyRank) {
  const [step, setStep] = useState(() => (!metaTutorialSeen() && !easyRank ? 'greeting' : null));
  useEffect(() => {
    if (step === 'unlock' && easyRank > 0) setStep('done');
  }, [step, easyRank]);
  const next = () => {
    if (step === 'greeting') setStep(easyRank > 0 ? 'done' : 'unlock');
    else if (step === 'done') {
      markMetaTutorialSeen();
      setStep(null);
    }
  };
  return {step, next};
}

const TITLES = {greeting: '성흔에 오신 걸 환영해요!', unlock: '첫 별 밝히기', done: '첫 별을 밝혔어요!'};

export default function MetaTreeTutorial({step, onNext}) {
  const confirmable = step === 'greeting' || step === 'done';
  useEffect(() => {
    if (!confirmable) return undefined;
    const onKeyDown = event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!event.repeat) onNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmable, onNext]);
  if (!step) return null;
  const action = confirmable && <TutorialContinueButton label={step === 'greeting' ? '다음' : '확인'} onClick={onNext}/>;
  return <section className="run-tutorial meta-tree-tutorial" aria-label="성흔 튜토리얼" onClick={event => event.stopPropagation()}>
    <span className="run-tutorial-portrait" aria-hidden="true"/>
    <TutorialSpeech key={step} speechKey={`meta-tree:${step}`} title={TITLES[step]} action={action}>
      {step === 'greeting' && <>
        <p>이곳 <strong>성흔</strong>에서는 전투에서 모은 재화로 별을 밝혀 영구적으로 강해질 수 있어요.</p>
        <p>한 번 밝힌 별은 다음 판에도 계속 효과가 남아요.</p>
      </>}
      {step === 'unlock' && <>
        <p>빛나는 <strong>쉬움 모드 개방</strong> 별은 재화 없이 밝힐 수 있어요.</p>
        <p>별을 <strong>두 번</strong> 눌러 밝혀 보세요.</p>
      </>}
      {step === 'done' && <>
        <p>별을 한 번 누르면 효과와 비용을 볼 수 있고, 두 번 누르면 강화해요.</p>
        <p>밝힌 별과 선으로 이어진 별이 다음 목표예요. 재화를 모아 하나씩 밝혀 보세요!</p>
      </>}
    </TutorialSpeech>
  </section>;
}
