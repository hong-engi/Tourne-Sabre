import {render,screen,fireEvent} from '@testing-library/react';
import SkillBar from './SkillBar';
import {Player} from './object';
import {createSkills,activate,skillSnapshot} from './skills';

test('skills are passive tiles and spells keep their manual cast buttons',()=>{
  const p=new Player('test');p.skills=createSkills();const cast=jest.fn();
  const view=render(<SkillBar skills={skillSnapshot(p,0)} onActivate={cast} autoCast={{KeyD:false}}/>);
  const q=()=>screen.getByRole('group',{name:'역회전 베기 (자동 시전)'});
  expect(q()).toHaveAttribute('data-state','ready');
  expect(screen.queryByRole('button',{name:/역회전/})).not.toBeInTheDocument();
  activate(p,'KeyQ',100);
  view.rerender(<SkillBar skills={skillSnapshot(p,150)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','active');expect(q()).toHaveTextContent('발동 중');
  view.rerender(<SkillBar skills={skillSnapshot(p,500)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','cooldown');expect(q()).toHaveTextContent('2.9');
  view.rerender(<SkillBar skills={skillSnapshot(p,3400)} onActivate={cast}/>);
  expect(q()).toHaveAttribute('data-state','ready');
  view.rerender(<SkillBar skills={skillSnapshot(p,3400)} onActivate={cast} autoCast={{KeyD:false}}/>);
  fireEvent.click(screen.getByRole('button',{name:'D 돌격'}));expect(cast).toHaveBeenCalledWith('KeyD');
  view.rerender(<SkillBar skills={skillSnapshot(p,3400)} onActivate={cast} autoCast={{KeyD:true}}/>);
  expect(screen.getByText('AUTO')).toBeInTheDocument();
  expect(screen.queryByText('D')).not.toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'돌격 자동 시전'})).not.toBeInTheDocument();
});
test('skill and spell descriptions include cooldown details on hover and keyboard focus',()=>{
  const p=new Player('test');p.skills=createSkills();
  const view=render(<SkillBar skills={skillSnapshot(p,0)} onActivate={jest.fn()}/>);
  const q=screen.getByRole('group',{name:'역회전 베기 (자동 시전)'});
  expect(document.getElementById('skill-tooltip-skill:reverse')).toHaveTextContent('재사용 대기시간 3.0초');
  q.focus();
  expect(q).toHaveFocus();
  expect(q.getAttribute('aria-describedby')).toContain('skill-tooltip-skill:reverse');
  view.unmount();
});
