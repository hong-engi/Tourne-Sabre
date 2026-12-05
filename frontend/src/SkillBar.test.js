import {render,screen,fireEvent} from '@testing-library/react';
import SkillBar from './SkillBar';
import {Player} from './object';
import {createSkills,activate,skillSnapshot} from './skills';

test('skills are passive tiles and spells keep their manual cast buttons',()=>{
  const p=new Player('test');p.skills=createSkills();const cast=jest.fn();
  render(<SkillBar skills={skillSnapshot(p,0)} onActivate={cast}/>);
  expect(screen.queryByRole('button',{name:/역회전/})).not.toBeInTheDocument();
  const buttons=screen.getAllByRole('button');
  expect(buttons.length).toBeGreaterThan(0);
  fireEvent.click(buttons[0]);
  expect(cast).toHaveBeenCalledTimes(1);
  expect(cast).toHaveBeenCalledWith(expect.stringMatching(/^Key/));
});
test('skill tiles are focusable and linked to a tooltip description',()=>{
  const p=new Player('test');p.skills=createSkills();
  const view=render(<SkillBar skills={skillSnapshot(p,0)} onActivate={jest.fn()}/>);
  const q=screen.getByRole('group',{name:'역회전 베기 (자동 시전)'});
  const ids=q.getAttribute('aria-describedby').split(' ');
  expect(ids.some(id=>document.getElementById(id)?.getAttribute('role')==='tooltip')).toBe(true);
  q.focus();
  expect(q).toHaveFocus();
  view.unmount();
});
