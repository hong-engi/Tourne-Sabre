import swordsaintUrl from './assets/pixel/weapons/307-swordsaint-sword.png';
import spinnerUrl from './assets/pixel/weapons/308-spinner-sword.png';
import duelistUrl from './assets/pixel/weapons/309-duelist-sword.png';
import bladedancerUrl from './assets/pixel/weapons/310-bladedancer-sword.png';
import sabreSentinelUrl from './assets/pixel/weapons/311-sabre-sentinel-sword.png';
import clockJudgeUrl from './assets/pixel/weapons/854-clock-judge-sword-redraw.png';
import sicklerBladeUrl from './assets/pixel/effects/sickle.png';
import lancerUrl from './assets/pixel/weapons/354-lancer-long-spear.png';
import pendulumUrl from './assets/pixel/weapons/859-pendulum-axe-burning.png';
import clockhandUrl from './assets/pixel/weapons/356-clockhand-sword.png';

export const enemyWeaponArt = {
  swordsaint: {url:swordsaintUrl, tint:'174,132,69'},
  spinner: {url:spinnerUrl},
  duelist: {url:duelistUrl, tint:'179,110,109'},
  bladedancer: {url:bladedancerUrl, tint:'207,144,174'},
  sabreSentinel: {url:sabreSentinelUrl, tint:'255,183,108'},
  clockJudge: {url:clockJudgeUrl},
  sickler: {url:sicklerBladeUrl,tint:'232,216,160'},
  lancer: {url:lancerUrl, size:[15,66], tint:'208,174,111'},
  pendulum: {url:pendulumUrl, size:[48,112], frames:4, frameMs:100, tint:'255,150,60'},
  clockhand: {url:clockhandUrl, size:[24,112], tint:'156,207,218'},
};
