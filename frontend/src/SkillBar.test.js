import {render,screen,fireEvent} from '@testing-library/react';
import SkillBar from './SkillBar';
import {Player} from './object';
import {createSkills,activate,skillSnapshot} from './skills';

test('ready, active, and cooldown states have distinct labels and button availability',()=>{
  const p=new Player('test');p.skills=createSkills();const cast=jest.fn();
  const view=render(<SkillBar skills={skillSnapshot(p,0)} onActivate={cast}/>);
  const q=()=>screen.getByRole('button',{name:'Q 역회전 베기'});
  expect(q()).toHaveAttribute('data-state','ready');expect(q()).toHaveTextContent('준비 완료');
  fireEvent.click(q());expect(cast).toHaveBeenCalledWith('KeyQ');
  activate(p,'KeyQ',100);
  view.rerender(<SkillBar skills={skillSnapshot(p,150)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','active');expect(q()).toHaveTextContent('발동 중');expect(q()).toBeDisabled();
  view.rerender(<SkillBar skills={skillSnapshot(p,500)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','cooldown');expect(q()).toHaveTextContent('재사용 대기');expect(q()).toHaveTextContent('2.9');
  expect(q()).toBeDisabled();
  view.rerender(<SkillBar skills={skillSnapshot(p,3400)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','ready');expect(q()).toBeEnabled();
});
test('equipped skill and spell descriptions include cooldown details on hover and keyboard focus',()=>{
  const p=new Player('test');p.skills=createSkills();
  const view=render(<SkillBar skills={skillSnapshot(p,0)} onActivate={jest.fn()}/>);
  const q=screen.getByRole('button',{name:'Q 역회전 베기'});
  expect(document.getElementById('skill-tooltip-KeyQ')).toHaveTextContent('재사용 대기시간 3.0초');
  q.focus();
  expect(q).toHaveFocus();
  expect(q.getAttribute('aria-describedby')).toContain('skill-tooltip-KeyQ');
  view.unmount();
});
test('twin thrust blocks repeat casting during its animation, then exposes the remaining charge',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['twin'];p.skills.charges=3;
  activate(p,'KeyR',100);
  const view=render(<SkillBar skills={skillSnapshot(p,200)} onActivate={jest.fn()}/>);
  expect(screen.getByRole('button',{name:'R 찌르기'})).toBeDisabled();
  view.rerender(<SkillBar skills={skillSnapshot(p,500)} onActivate={jest.fn()}/>);
  const r=screen.getByRole('button',{name:'R 찌르기'});
  expect(r).toBeEnabled();expect(r).toHaveTextContent('2 / 3회');expect(r).toHaveAttribute('data-state','ready');
});
test('charged skills show ready look, recharge progress and count together',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['twin'];p.skills.charges=3;
  activate(p,'KeyR',100);
  const snap=skillSnapshot(p,500).find(s=>s.code==='KeyR');
  expect(snap.charges).toBe(2);expect(snap.maxCharges).toBe(3);expect(snap.remaining).toBe(0);expect(snap.rechargeRemaining).toBeGreaterThan(0);
  render(<SkillBar skills={skillSnapshot(p,500)} onActivate={jest.fn()}/>);
  const r=screen.getByRole('button',{name:'R 찌르기'});
  expect(r).toHaveAttribute('data-state','ready');expect(r).toHaveAttribute('data-charging','true');
  expect(r).toHaveTextContent('준비 완료 · 충전 중');expect(r).toHaveTextContent('2 / 3회');
  const pips=r.querySelector('.charge-pips');
  expect(pips).toHaveAttribute('data-charges','2');expect(pips).toHaveAttribute('data-max','3');
  expect(pips.querySelectorAll('.charge-pip-full')).toHaveLength(2);
  expect(pips.querySelector('.charge-pip-fill')).not.toBeNull();
  expect(r.querySelector('.skill-timer-track')).not.toBeNull();
});
test('ready skills hide the timer bar; full charge skills too',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['twin'];p.skills.charges=3;
  render(<SkillBar skills={skillSnapshot(p,0)} onActivate={jest.fn()}/>);
  const q=screen.getByRole('button',{name:'Q 역회전 베기'}),r=screen.getByRole('button',{name:'R 찌르기'});
  expect(q.querySelector('.skill-timer-track')).toBeNull();
  expect(r.querySelector('.skill-timer-track')).toBeNull();
  expect(r.querySelectorAll('.charge-pip-full')).toHaveLength(3);
});
test('turret twin exposes its two charges',()=>{
  const p=new Player('test');p.skills=createSkills();p.augments=['turretTwin'];p.loadout=['turret','giant','accel','thrust'];
  const snap0=skillSnapshot(p,0).find(s=>s.id==='turret');
  expect(snap0).toBeDefined();
  expect(snap0.maxCharges).toBe(2);expect(snap0.charges).toBe(2);
});
