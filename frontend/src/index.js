import React, {lazy, Suspense} from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import {reloadOnUpdate} from './updates';

const EnemyLab = lazy(() => import('./EnemyLab'));
const isLab = new URLSearchParams(window.location.search).has('lab');
const screen = isLab ? (
  <Suspense fallback={<p role="status">도감 불러오는 중…</p>}>
    <EnemyLab />
  </Suspense>
) : <App />;

ReactDOM.render(
  <React.StrictMode>
    {screen}
  </React.StrictMode>,
  document.getElementById('root')
);
reportWebVitals();
if (isLab && process.env.NODE_ENV==='development') reloadOnUpdate();
