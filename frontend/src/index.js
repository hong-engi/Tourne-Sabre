import React from 'react';
import ReactDOM from 'react-dom';
import './index.css';
import App from './App';
import EnemyLab from './EnemyLab';
import reportWebVitals from './reportWebVitals';
import {FEEDBACK_ENABLED} from './buildFlags';

ReactDOM.render(
  <React.StrictMode>
    {FEEDBACK_ENABLED && new URLSearchParams(window.location.search).has('lab') ? <EnemyLab /> : <App />}
  </React.StrictMode>,
  document.getElementById('root')
);
reportWebVitals();
