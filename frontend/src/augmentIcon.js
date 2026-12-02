import React from 'react';
import timeStop from './assets/pixel/augments/224-augment-hud-time-stop.png';
import elasticArm from './assets/pixel/augments/225-augment-hud-elastic-arm.png';
import laserPointer from './assets/pixel/augments/226-augment-hud-laser-pointer.png';
import doomRoulette from './assets/pixel/augments/227-augment-hud-doom-roulette.png';
import gravityFlip from './assets/pixel/augments/228-augment-hud-gravity-flip.png';
import gravityToy from './assets/pixel/augments/229-augment-hud-gravity-toy.png';
import mirrorRoom from './assets/pixel/augments/230-augment-hud-mirror-room.png';
import hpSwap from './assets/pixel/augments/231-augment-hud-hp-swap.png';
import discoBall from './assets/pixel/augments/232-augment-hud-disco-ball.png';
import elementalist from './assets/pixel/augments/233-augment-hud-elementalist.png';
import dragonBreath from './assets/pixel/augments/234-augment-hud-dragon-breath.png';
import randomAugmentTrial from './assets/pixel/augments/235-augment-hud-random-augment-trial.png';
import skillRoulette from './assets/pixel/augments/236-augment-hud-skill-roulette.png';
import bossRush from './assets/pixel/augments/237-augment-hud-boss-rush.png';
import lightspeedSlash from './assets/pixel/augments/238-augment-hud-lightspeed-slash.png';
import suicideSatellite from './assets/pixel/augments/239-augment-hud-suicide-satellite.png';
import powerZone from './assets/pixel/augments/240-augment-hud-power-zone.png';
import spellSwapper from './assets/pixel/augments/241-augment-hud-spell-swapper.png';
import bossTransform from './assets/pixel/augments/242-augment-hud-boss-transform.png';
import ringMiniGame from './assets/pixel/augments/243-augment-hud-ring-mini-game.png';
import skillCopier from './assets/pixel/augments/244-augment-hud-skill-copier.png';
import shadowLegion from './assets/pixel/augments/245-augment-hud-shadow-legion.png';
import chaosBlade from './assets/pixel/augments/246-augment-hud-chaos-blade.png';
import doubleOrNothing from './assets/pixel/augments/247-augment-hud-double-or-nothing.png';
import goldenCoinFlip from './assets/pixel/augments/248-augment-hud-golden-coin-flip.png';
import casinoRoyale from './assets/pixel/augments/249-augment-hud-casino-royale.png';
import unlimitedBladeWorks from './assets/pixel/augments/250-augment-hud-unlimited-blade-works.png';
import soulBond from './assets/pixel/augments/251-augment-hud-soul-bond.png';
import borrowedPower from './assets/pixel/augments/252-augment-hud-borrowed-power.png';
import sheath from './assets/pixel/augments/253-augment-hud-sheath.png';
import gearShift from './assets/pixel/augments/254-augment-hud-gear-shift.png';
import swordChorus from './assets/pixel/augments/255-augment-hud-sword-chorus.png';
import bladeWalk from './assets/pixel/augments/256-augment-hud-blade-walk.png';
import bowlingBall from './assets/pixel/augments/257-augment-hud-bowling-ball.png';
import diceSword from './assets/pixel/augments/258-augment-hud-dice-sword.png';
import endlessScabbard from './assets/pixel/augments/259-augment-hud-endless-scabbard.png';
import windupClockBlade from './assets/pixel/augments/260-augment-hud-windup-clock-blade.png';
import workshopHeart from './assets/pixel/augments/261-augment-hud-workshop-heart.png';
import savedMana from './assets/pixel/augments/262-augment-hud-saved-mana.png';
import balance from './assets/pixel/augments/263-augment-hud-balance.png';
import bewildered from './assets/pixel/augments/264-augment-hud-bewildered.png';
import bloodShield from './assets/pixel/augments/265-augment-hud-blood-shield.png';
import bloodStorm from './assets/pixel/augments/266-augment-hud-blood-storm.png';
import chaosConcert from './assets/pixel/augments/267-augment-hud-chaos-concert.png';
import comboMaster from './assets/pixel/augments/268-augment-hud-combo-master.png';
import contactCounterBlade from './assets/pixel/augments/269-augment-hud-contact-counter-blade.png';
import dawnForge from './assets/pixel/augments/270-augment-hud-dawn-forge.png';
import deathDomino from './assets/pixel/augments/271-augment-hud-death-domino.png';
import doom from './assets/pixel/augments/272-augment-hud-doom.png';
import elementReverse from './assets/pixel/augments/273-augment-hud-element-reverse.png';
import endlessDance from './assets/pixel/augments/274-augment-hud-endless-dance.png';
import fourBreaths from './assets/pixel/augments/275-augment-hud-four-breaths.png';
import glance from './assets/pixel/augments/276-augment-hud-glance.png';
import grudge from './assets/pixel/augments/277-augment-hud-grudge.png';
import killChain from './assets/pixel/augments/278-augment-hud-kill-chain.png';
import nearMiss from './assets/pixel/augments/279-augment-hud-near-miss.png';
import nebula from './assets/pixel/augments/280-augment-hud-nebula.png';
import pacifistCounter from './assets/pixel/augments/281-augment-hud-pacifist-counter.png';
import risingFervor from './assets/pixel/augments/282-augment-hud-rising-fervor.png';
import scarCollector from './assets/pixel/augments/283-augment-hud-scar-collector.png';
import scratchTicket from './assets/pixel/augments/284-augment-hud-scratch-ticket.png';
import selfDestruct from './assets/pixel/augments/285-augment-hud-self-destruct.png';

const rules=require('./gameRules');

const augmentArt={
  timeStop,elasticArm,laserPointer,doomRoulette,gravityFlip,gravityToy,mirrorRoom,hpSwap,
  discoBall,elementalist,dragonBreath,randomAugmentTrial,skillRoulette,bossRush,lightspeedSlash,
  suicideSatellite,powerZone,spellSwapper,bossTransform,ringMiniGame,skillCopier,shadowLegion,
  chaosBlade,doubleOrNothing,goldenCoinFlip,casinoRoyale,unlimitedBladeWorks,soulBond,borrowedPower,
  sheath,gearShift,swordChorus,bladeWalk,bowlingBall,diceSword,endlessScabbard,windupClockBlade,
  workshopHeart,savedMana,balance,bewildered,bloodShield,bloodStorm,chaosConcert,comboMaster,
  contactCounterBlade,dawnForge,deathDomino,doom,elementReverse,
  endlessDance,fourBreaths,glance,grudge,killChain,nearMiss,
  nebula,pacifistCounter,risingFervor,scarCollector,scratchTicket,selfDestruct,
};

export function augmentIconSrc(id){return augmentArt[id]||null;}

export function AugmentIcon({id,name,className=''}){
  const src=augmentIconSrc(id);
  return src
    ? <img className={`augment-icon${className?` ${className}`:''}`} src={src} alt="" aria-hidden="true" draggable="false" title={name}/>
    : <span className={`augment-icon augment-icon-fallback${className?` ${className}`:''}`} aria-hidden="true" title={name}/>;
}

export function AugmentHud({augments=[]}){
  const counts=new Map();
  augments.filter(augmentIconSrc).forEach(id=>counts.set(id,(counts.get(id)||0)+1));
  if(!counts.size)return null;
  return <div className="augment-hud" aria-label="보유 증강">
    {[...counts].map(([id,count])=>{
      const augment=rules.AUGMENTS.find(item=>item.id===id);
      if(!augment)return null;
      return <span className="augment-hud-item" key={id} title={`${augment.name}${count>1?` ×${count}`:''}`} aria-label={`${augment.name}${count>1?` ${count}회`:''}`}>
        <AugmentIcon id={id} name={augment.name}/>{count>1&&<span className="augment-hud-count">{count}</span>}
      </span>;
    })}
  </div>;
}
