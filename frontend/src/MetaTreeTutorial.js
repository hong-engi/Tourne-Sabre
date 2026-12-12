import React, {useEffect, useState} from 'react';
import {TutorialSpeech, TutorialContinueButton} from './ControlsTutorial';

const STORAGE_KEY = 'ts_meta_tree_tutorial';
export const META_TUTORIAL_NODE = null;

function metaTutorialSeen() {
  try { return window.localStorage.getItem(STORAGE_KEY) === '1'; } catch (e) { return false; }
}

function markMetaTutorialSeen() {
  try { window.localStorage.setItem(STORAGE_KEY, '1'); } catch (e) { /* ignore */ }
}

// First visit to 성흔: introduce the constellation hub (기원의 별 + 3 nebulae), then explain star upgrades.
export function useMetaTreeTutorial(_legacyRank) {
  const [step, setStep] = useState(() => (!metaTutorialSeen() ? 'greeting' : null));
  const next = () => {
    if (step === 'greeting') setStep('done');
    else if (step === 'done') {
      markMetaTutorialSeen();
      setStep(null);
    }
  };
  return {step, next};
}

const TITLES = {greeting: '성흔에 오신 걸 환영해요!', done: '별을 밝혀 강해지세요'};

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
        <p>가운데 <strong>기원의 별</strong>을 둘러싼 세 성운을 눌러 안으로 들어가 보세요.</p>
      </>}
      {step === 'done' && <>
        <p>별을 한 번 누르면 효과와 비용을 볼 수 있고, 두 번 누르면 강화해요.</p>
        <p>밝힌 별과 선으로 이어진 별이 다음 목표예요. 모든 성운을 완성하면 기원의 별이 깨어납니다!</p>
      </>}
    </TutorialSpeech>
  </section>;
}
