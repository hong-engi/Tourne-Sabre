import crit from './assets/pixel/synergies/57-synergy-crit.png';
import swordResonance from './assets/pixel/synergies/58-synergy-sword-resonance.png';
import summoner from './assets/pixel/synergies/59-synergy-summoner.png';
import spinManiac from './assets/pixel/synergies/60-synergy-spin-maniac.png';

const synergyArt = {
  crit,
  swordResonance,
  summoner,
  spinManiac,
};

export default function SynergyIcon({id,className=''}){
  const src=synergyArt[id];
  return src
    ? <img className={`synergy-icon${className?` ${className}`:''}`} src={src} alt="" aria-hidden="true" draggable="false"/>
    : <span className={`synergy-icon-fallback${className?` ${className}`:''}`} aria-hidden="true"/>;
}
