import React from 'react';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import EnemyLab, {IdeaMemo} from './EnemyLab';

jest.mock('./mapdraw', () => ({
  addEffect: jest.fn(),
  drawLabPortrait: jest.fn(),
  drawLabScene: jest.fn(),
  resetEffects: jest.fn(),
}));

const MOCK_TYPES = [
  {type: 'spinner', tier: 'normal', hp: 100, speed: 3, xp: 10, contact: 5, r: 20},
  {type: 'charger', tier: 'normal', hp: 120, speed: 4, xp: 12, contact: 8, r: 22},
  {type: 'stalker', tier: 'normal', hp: 90, speed: 5, xp: 11, contact: 6, r: 18},
];

beforeEach(() => {
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({setTransform: jest.fn()});
  window.history.replaceState(null, '', '/?lab&enemy=spinner');
  global.fetch = jest.fn((url, options={}) => {
    if (String(url).endsWith('/types')) return Promise.resolve({ok: true, json: () => Promise.resolve(MOCK_TYPES)});
    if (String(url).endsWith('/notes')) return Promise.resolve({ok: true, json: () => Promise.resolve({})});
    if (String(url).includes('/types/')&&options.method==='PUT') {
      const type=String(url).split('/').pop(),{key,value}=JSON.parse(options.body);
      return Promise.resolve({ok:true,json:()=>Promise.resolve({...MOCK_TYPES.find(item=>item.type===type),[key]:value})});
    }
    return Promise.resolve({ok: true, json: () => Promise.resolve({enemies: [], dummy: {x: 0, y: 0}, projectiles: [], hits: 0, damage: 0})});
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('the monster description stays a single editable row as hit stats update', async () => {
  window.history.replaceState(null, '', '/?lab&enemy=charger');
  jest.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const fetchDefault=global.fetch.getMockImplementation(), steps=[];
  global.fetch.mockImplementation((url,options)=>{
    if (!String(url).endsWith('/step/charger')) return fetchDefault(url,options);
    return new Promise(resolve=>steps.push(hits=>resolve({ok:true,json:async()=>({
      enemies:[],projectiles:[],dummy:{x:0,y:0,sw_angle:0},hits,damage:hits*6,damageTaken:6,
    })})));
  });

  render(<EnemyLab/>);
  const dialog=await screen.findByRole('dialog');
  const sidebar=within(dialog.querySelector('.lab-sidebar'));
  const summary='화살표 예고 후 가속·감속 돌진';
  const description=sidebar.getByText(summary);
  for (const hits of [1,2,3]) {
    await waitFor(()=>expect(steps.length).toBeGreaterThan(0));
    steps.shift()(hits);
    await within(dialog).findByText(`${hits}회 / ${hits*6}`);
    expect(sidebar.getAllByText(summary)).toEqual([description]);
  }
  fireEvent.click(description);
  expect(sidebar.getByRole('textbox',{name:'툴팁 설명'})).toHaveValue(summary);
});

test('Cmd + Arrow keys switch enemies even in playable mode without stealing textarea shortcuts', async () => {
  render(<EnemyLab />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('spinner');

  // Plain ArrowRight in playable mode moves the character, not the selected enemy.
  fireEvent.keyDown(window, {key: 'ArrowRight', code: 'ArrowRight'});
  expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('spinner');

  // Enemies follow the boss-theme order: stalker, charger (기본), then spinner (검성), wrapping around.
  // Cmd + ArrowRight switches to the next enemy and calls preventDefault.
  const nextEv = new KeyboardEvent('keydown', {key: 'ArrowRight', code: 'ArrowRight', metaKey: true, bubbles: true, cancelable: true});
  window.dispatchEvent(nextEv);
  expect(nextEv.defaultPrevented).toBe(true);
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('stalker'));

  // Cmd + ArrowDown also moves to the next enemy.
  fireEvent.keyDown(window, {key: 'ArrowDown', code: 'ArrowDown', metaKey: true});
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('charger'));

  // Cmd + ArrowLeft moves to the previous enemy.
  fireEvent.keyDown(window, {key: 'ArrowLeft', code: 'ArrowLeft', metaKey: true});
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('stalker'));

  // Cmd + ArrowUp moves to the previous enemy.
  fireEvent.keyDown(window, {key: 'ArrowUp', code: 'ArrowUp', metaKey: true});
  await waitFor(() => expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('spinner'));

  // Note status selector (메모/수정 요청/반영됨) is removed.
  expect(screen.queryByLabelText('메모 상태')).not.toBeInTheDocument();

  // Cmd + Arrow inside the note textarea does not switch enemies.
  const noteArea = screen.getByLabelText('수정 메모');
  fireEvent.keyDown(noteArea, {key: 'ArrowRight', code: 'ArrowRight', metaKey: true});
  expect(screen.getByRole('dialog').querySelector('code').textContent).toBe('spinner');
});

test('Cmd+= opens the idea memo from inside a field (Korean layout too), Enter saves and refocuses that field', async () => {
  render(<><textarea aria-label="다른 메모" /><IdeaMemo tab="augment" /></>);
  const other = screen.getByLabelText('다른 메모');
  other.focus();
  fireEvent.keyDown(other, {key: '=', code: 'Equal', metaKey: true});
  const input = screen.getByLabelText('아이디어 내용');
  fireEvent.change(input, {target: {value: '처치 시 검이 하나 더 생김'}});
  fireEvent.keyDown(input, {key: 'Enter', code: 'Enter'});
  await waitFor(() => expect(screen.queryByLabelText('아이디어 내용')).not.toBeInTheDocument());
  const post = global.fetch.mock.calls.find(([, o]) => o && o.method === 'POST');
  expect(String(post[0])).toMatch(/\/ideas$/);
  expect(JSON.parse(post[1].body)).toEqual({tab: 'augment', text: '처치 시 검이 하나 더 생김'});
  await waitFor(() => expect(document.activeElement).toBe(other));
});

test('Esc closes the open idea box first, even when focus is elsewhere', () => {
  const onEsc=jest.fn();
  window.addEventListener('keydown', onEsc);
  render(<IdeaMemo tab="skill" />);
  fireEvent.click(screen.getByLabelText('새 아이디어 메모'));
  document.activeElement.blur();
  fireEvent.keyDown(document.body, {key: 'Escape', code: 'Escape'});
  expect(screen.queryByLabelText('아이디어 내용')).not.toBeInTheDocument();
  expect(onEsc).not.toHaveBeenCalled();
  window.removeEventListener('keydown', onEsc);
});

test('monster stats save on Enter and Escape cancels without closing the dialog', async()=>{
  render(<EnemyLab/>);
  const hp=await screen.findByLabelText('체력');
  fireEvent.change(hp,{target:{value:'150'}});
  fireEvent.keyDown(hp,{key:'Escape',code:'Escape'});
  expect(hp).toHaveValue(100);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([,options])=>options?.method==='PUT')).toBe(false);

  fireEvent.change(hp,{target:{value:'150'}});
  fireEvent.keyDown(hp,{key:'Enter',code:'Enter'});
  await waitFor(()=>expect(hp).toHaveValue(150));
  const save=global.fetch.mock.calls.find(([url,options])=>String(url).endsWith('/types/spinner')&&options?.method==='PUT');
  expect(JSON.parse(save[1].body)).toEqual({key:'hp',value:150});
  expect(screen.getByRole('dialog')).toBeInTheDocument();

  const speed=screen.getByLabelText('속도');
  fireEvent.change(speed,{target:{value:'0'}});
  fireEvent.blur(speed);
  await waitFor(()=>expect(global.fetch.mock.calls.some(([url,options])=>String(url).endsWith('/types/spinner')&&options?.method==='PUT'&&JSON.parse(options.body).key==='speed')).toBe(true));
  expect(JSON.parse(global.fetch.mock.calls.filter(([url,options])=>String(url).endsWith('/types/spinner')&&options?.method==='PUT').at(-1)[1].body)).toEqual({key:'speed',value:0});
});

test('monster grid groups enemies under boss themes and can switch back to a flat list', async () => {
  window.history.replaceState(null, '', '/?lab');
  render(<EnemyLab />);
  await waitFor(() => expect(screen.getByRole('heading', {name: /기본 3종/})).toBeInTheDocument());
  expect(screen.getByRole('heading', {name: /종루의 검성/})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '목록'}));
  expect(screen.queryByRole('heading', {name: /종루의 검성/})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', {name: '보스 컨셉'}));
});

test('release mode hides dev tools, memos, stat editors, augment ideas tab, and places nav buttons on screen edges', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augmentIdea&enemy=spinner');
  render(<EnemyLab devTools={false} />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  expect(screen.queryByRole('tab', {name: '증강 아이디어'})).not.toBeInTheDocument();
  expect(screen.queryByLabelText('새 아이디어 메모')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('직접 조작')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('모션 감소')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('카메라 모드')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('수정 메모')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('체력')).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => String(url).endsWith('/notes'))).toBe(false);
  const dialog = screen.getByRole('dialog');
  const prevBtn = screen.getByRole('button', {name: '이전 적'});
  const nextBtn = screen.getByRole('button', {name: '다음 적'});
  expect(dialog.querySelector('.lab-modal-bar')).not.toContainElement(prevBtn);
  expect(dialog.querySelector('.lab-modal-body')).toContainElement(prevBtn);
  expect(dialog.querySelector('.lab-modal-body')).toContainElement(nextBtn);
});
