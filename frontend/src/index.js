import './storageMigration';
import React, {lazy, Suspense} from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import {showUpdateBadge} from './updates';
import {FEEDBACK_ENABLED} from './buildFlags';
import {StandaloneMemoHost} from './PauseMemo';

const EnemyLab = lazy(() => import('./EnemyLab'));
const EffectComparison = lazy(() => import('./EffectComparison'));
const query = new URLSearchParams(window.location.search);
const screen = query.has('lab') ? (
  <>
    <Suspense fallback={<p role="status">도감 불러오는 중…</p>}>
      {query.get('tab')==='effects'?<EffectComparison />:<EnemyLab />}
    </Suspense>
    {FEEDBACK_ENABLED && <StandaloneMemoHost />}
  </>
) : <App dpsPractice={query.has('dps')} />;

ReactDOM.render(
  <React.StrictMode>
    {screen}
  </React.StrictMode>,
  document.getElementById('root')
);
reportWebVitals();
if (process.env.NODE_ENV==='development') showUpdateBadge();
