import crit from './assets/pixel/synergies/57-synergy-crit.png';
import swordResonance from './assets/pixel/synergies/58-synergy-sword-resonance.png';
import summoner from './assets/pixel/synergies/59-synergy-summoner.png';
import spinManiac from './assets/pixel/synergies/60-synergy-spin-maniac.png';

import speedDemon from './assets/pixel/synergies/61-synergy-speed-demon.png';
import titan from './assets/pixel/synergies/62-synergy-titan.png';
import demolitionist from './assets/pixel/synergies/63-synergy-demolitionist.png';
import pyromancer from './assets/pixel/synergies/64-synergy-pyromancer.png';
import chronomancer from './assets/pixel/synergies/65-synergy-chronomancer.png';
import resolve from './assets/pixel/synergies/67-synergy-resolve.png';
import immortal from './assets/pixel/synergies/68-synergy-immortal.png';
import dominator from './assets/pixel/synergies/130-synergy-dominator-pixel-redraw.png';
import gambler from './assets/pixel/synergies/216-synergy-gambler.png';
import toy from './assets/pixel/synergies/217-synergy-toy.png';
import anomaly from './assets/pixel/synergies/218-synergy-anomaly.png';
import cartoon from './assets/pixel/synergies/219-synergy-cartoon.png';
import stacking from './assets/pixel/synergies/220-synergy-stacking.png';

const synergyArt = {
  crit,
  swordResonance,
  summoner,
  spinManiac,
  speedDemon,
  titan,
  demolitionist,
  pyromancer,
  chronomancer,
  resolve,
  immortal,
  dominator,
  gambler,
  toy,
  anomaly,
  cartoon,
  stacking,
};

export default function SynergyIcon({id,className=''}){
  const src=synergyArt[id];
  return src
    ? <img className={`synergy-icon${className?` ${className}`:''}`} src={src} alt="" aria-hidden="true" draggable="false"/>
    : <span className={`synergy-icon-fallback${className?` ${className}`:''}`} aria-hidden="true"/>;
}
