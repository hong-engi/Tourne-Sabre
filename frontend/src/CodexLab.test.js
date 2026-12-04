import React from 'react';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import EnemyLab from './EnemyLab';
import CodexLab, {filterItems} from './CodexLab';
import {scenarioFor} from './codexScenario';
import {addEffect} from './mapdraw';
const {catalog}=require('./codexCatalog');
const rules=require('./gameRules');

jest.mock('./mapdraw', () => ({
  addEffect: jest.fn(),
  drawLabPortrait: jest.fn(),
  drawLabScene: jest.fn(),
  resetEffects: jest.fn(),
}));

const ITEMS=catalog(rules);
const item=id=>ITEMS.find(i=>i.id===id);
let steps;

beforeEach(() => {
  steps=[];
  addEffect.mockClear();
  // Any 2D call is a no-op so card sketches and the stage can draw.
  // Gradients come back with addColorStop so glow fills can be built.
  const ctx=new Proxy({}, {get: (t, k) => (k in t ? t[k] : () => ({width: 0, addColorStop: () => {}})), set: (t, k, v) => {t[k]=v; return true;}});
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  global.fetch = jest.fn((url, opts) => {
    const u=String(url);
    if (u.endsWith('/feedback')) return Promise.resolve({ok: true, json: () => Promise.resolve({vampire: {text: '회복 숫자가 잘 안 보임', at: 'x'}})});
    if (u.includes('/feedback/')) return Promise.resolve({ok: true, json: () => Promise.resolve({text: JSON.parse(opts.body).text, at: 'y'})});
    if (u.includes('/codex/')) {
      steps.push({url: u, body: opts && opts.body ? JSON.parse(opts.body) : null});
      return Promise.resolve({ok: true, json: () => Promise.resolve({enemies: [], projectiles: [], hits: 0, damage: 0, damageTaken: 0, attackHits: [], attack: {}})});
    }
    if (u.endsWith('/types')) return Promise.resolve({ok: true, json: () => Promise.resolve([])});
    if (u.endsWith('/notes')) return Promise.resolve({ok: true, json: () => Promise.resolve({})});
    return Promise.resolve({ok: true, json: () => Promise.resolve({})});
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('catalog covers every skill, spell and augment in its own section', () => {
  expect(ITEMS.filter(i=>i.section==='skill')).toHaveLength(rules.SKILLS.length);
  expect(ITEMS.filter(i=>i.section==='spell')).toHaveLength(rules.SPELLS.length);
  expect(ITEMS.filter(i=>i.section==='augment')).toHaveLength(rules.AUGMENTS.length);
  const fb={vampire:{text:'x'}};
  expect(filterItems(ITEMS,{written:'done'},fb).map(i=>i.id)).toEqual(['vampire']);
});

test('scenarios equip the needed kit and build the trigger situation', () => {
  const berserk=scenarioFor(item('berserk'));
  expect(berserk.hpRatio).toBeLessThanOrEqual(.5);
  expect(berserk.setup.augments).toEqual(['berserk']);
  const guillotine=scenarioFor(item('guillotine'));
  expect(guillotine.setup.enemyHp).toBeLessThanOrEqual(.12);
  expect(guillotine.hpRatio).toBe(1);
  const xq02=scenarioFor(item('xQ02'));
  expect(xq02.loadout[0]).toBe('thrust');
  expect(xq02.autoCodes).toEqual(['KeyQ']);
  const blink=scenarioFor(item('blink'));
  expect(blink.spells[0]).toBe('blink');
  expect(blink.autoCodes).toEqual(['KeyD']);
  expect(scenarioFor(item('swordWall')).setup.pack).toBe(7);
  expect(scenarioFor(item('timeShell')).spells[0]).toBe('heal');
  expect(scenarioFor(item('afterimage')).loadout[0]).toBe('dash');
  expect(scenarioFor(item('scarCollector')).spells).toContain('ignite');
  for(const id of ['mirror','xD01','echoArt','timeSplitter','workshopHeart','causalKnot','bladeRain','kingsMarch','afterimage','phoenix']){
    expect(item(id).fx).toBeTruthy();
  }
  const echo=scenarioFor(item('echoArt'));
  expect(echo.loadout).toContain('crossScar');
  expect(echo.autoCodes).toEqual(['KeyQ']);
  const ts=scenarioFor(item('timeSplitter'));
  expect(ts.loadout).toContain('crossScar');
  expect(ts.autoCodes).toEqual(['KeyQ']);
});

test('Lab header switches between 몬스터/스킬/주문/증강 and keeps the tab in the URL', async () => {
  window.history.replaceState(null, '', '/?lab');
  render(<EnemyLab />);
  expect(screen.getByRole('tab', {name: '몬스터'})).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('tab', {name: '증강'}));
  expect(window.location.search).toContain('tab=augment');
  expect(await screen.findByText('회복 숫자가 잘 안 보임')).toBeInTheDocument();
  expect(screen.getByText(item('vampire').name).closest('button').querySelector('.codex-meta')).toHaveTextContent('최대 3회 선택');
  fireEvent.click(screen.getByRole('tab', {name: '주문'}));
  expect(window.location.search).toContain('tab=spell');
  expect(screen.getByText(item('blink').name)).toBeInTheDocument();
});

test('opening an augment runs its training ground with the augment and situation', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment');
  render(<CodexLab section="augment" />);
  fireEvent.change(screen.getByLabelText('증강 검색'), {target: {value: 'berserk'}});
  fireEvent.click(screen.getByText(item('berserk').name).closest('button'));
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  const body=steps[0].body;
  expect(steps[0].url).toContain('/codex/berserk/step');
  expect(body.setup.augments).toEqual(['berserk']);
  expect(body.hp).toBeLessThanOrEqual(body.setup.hpmax*.5);
  expect(screen.getByRole('dialog')).toHaveTextContent('내 체력을 낮게 유지');
  expect(window.location.search).toContain('item=berserk');
  fireEvent.change(screen.getByLabelText('피드백'), {target: {value: '좋아요'}});
  fireEvent.keyDown(screen.getByLabelText('피드백'), {key: 's', metaKey: true});
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/feedback/berserk'), expect.objectContaining({method: 'PUT'})));
});

test('spell keys cast by physical code even with Korean characters (ㅇ on KeyD)', async () => {
  window.history.replaceState(null, '', '/?lab&tab=spell&item=blink');
  render(<CodexLab section="spell" />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  fireEvent.click(screen.getByLabelText('자동 시전'));
  fireEvent.keyDown(window, {key: 'ㅇ', code: 'KeyD'});
  expect(addEffect).toHaveBeenCalledWith('blink', expect.anything(), '');
  fireEvent.keyUp(window, {key: 'ㅇ', code: 'KeyD'});
  addEffect.mockClear();
  fireEvent.keyDown(window, {key: 'ㅇ', code: 'KeyD'});
  expect(addEffect).toHaveBeenCalledWith('blink', expect.anything(), '');
  fireEvent.keyDown(window, {key: 'Escape', code: 'Escape'});
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('touch training controls can manually cast the equipped skills and server spells', async () => {
  window.history.replaceState(null, '', '/?lab&tab=spell&item=ignite&touch');
  render(<CodexLab section="spell" devTools={false} />);
  fireEvent.click(screen.getByLabelText('자동 시전'));
  const pad=screen.getByRole('region', {name: '전투 스킬'});
  const spell=await within(pad).findByRole('button', {name: item('ignite').name});
  steps.length=0;
  fireEvent.click(spell);
  await waitFor(() => expect(steps.some(step => step.body?.spellCasts?.includes('ignite'))).toBe(true));
  fireEvent.click(within(pad).getByRole('button', {name: item('reverse').name}));
  await waitFor(() => expect(steps.some(step => step.body?.bursts?.some(burst => burst.id==='reverse'))).toBe(true));
});

test('augment training setup and stats open over the map and remember being opened', async () => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/?lab&tab=augment&item=berserk');
  const {unmount}=render(<CodexLab section="augment" />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  const trainingFolds=()=>[...screen.getByRole('dialog').querySelectorAll('details.lab-fold')].filter(d=>!/^(계수|연관)/.test(d.querySelector('summary').textContent));
  const folds=trainingFolds();
  expect(folds).toHaveLength(2);
  expect(screen.getByLabelText('모션 감소').closest('.codex-stage-panels')).toBeInTheDocument();
  folds.forEach(d=>{
    expect(d.closest('.lab-stage')).toBeInTheDocument();
    expect(d.open).toBe(false);
  });
  expect(screen.getByLabelText('피드백')).toBeVisible();
  folds[0].open=true;
  fireEvent(folds[0], new Event('toggle'));
  expect(window.localStorage.getItem('lab-fold-codex-situation')).toBe('1');
  unmount();
  render(<CodexLab section="augment" />);
  await waitFor(() => expect(trainingFolds()[0].open).toBe(true));
});

test('stackable augments let the user adjust stacks in the Lab sidebar and non-stackable ones hide it', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=armor');
  const {unmount}=render(<CodexLab section="augment" />);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  // Role queries scan the whole augment catalog behind the dialog; stay inside the dialog so the test stays fast.
  const dialog=within(screen.getByRole('dialog'));
  const group=dialog.getByRole('group', {name: '증강 스택'});
  const dec=dialog.getByRole('button', {name: '스택 감소'});
  const inc=dialog.getByRole('button', {name: '스택 증가'});
  expect(group).toHaveTextContent('1 / 3');
  expect(dec).toBeDisabled();
  expect(inc).not.toBeDisabled();
  expect(steps[steps.length-1].body.setup.augments).toEqual(['armor']);

  steps=[];
  fireEvent.click(inc);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  expect(group).toHaveTextContent('2 / 3');
  expect(dec).not.toBeDisabled();
  expect(steps[steps.length-1].body.setup.augments).toEqual(['armor', 'armor']);

  steps=[];
  fireEvent.click(inc);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  expect(group).toHaveTextContent('3 / 3');
  expect(inc).toBeDisabled();
  expect(steps[steps.length-1].body.setup.augments).toEqual(['armor', 'armor', 'armor']);

  steps=[];
  fireEvent.click(dec);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  expect(group).toHaveTextContent('2 / 3');
  expect(steps[steps.length-1].body.setup.augments).toEqual(['armor', 'armor']);

  unmount();
  window.history.replaceState(null, '', '/?lab&tab=augment&item=berserk');
  render(<CodexLab section="augment" />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  expect(screen.queryByRole('group', {name: '증강 스택'})).not.toBeInTheDocument();
});

test('Lab header stays visible in fullscreen view and switches sections directly', async () => {
  window.history.replaceState(null, '', '/?lab&tab=spell&item=blink');
  render(<EnemyLab />);
  const dialog=await screen.findByRole('dialog');
  const nav=screen.getByRole('tablist', {name: '도감 종류'});
  expect(nav).toBeVisible();
  expect(dialog).not.toContainElement(nav);
  fireEvent.click(screen.getByRole('tab', {name: '주문'}));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', {name: '몬스터'}));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(window.location.search).not.toContain('item=');
  expect(screen.getByRole('tab', {name: '몬스터'})).toHaveAttribute('aria-selected', 'true');
});

test('Cmd+arrow while typing feedback commits the text to the current item before moving on', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=berserk');
  render(<CodexLab section="augment" />);
  const box=await screen.findByLabelText('피드백');
  box.focus();
  fireEvent.change(box, {target: {value: '더 세게 해야 함'}});
  fireEvent.keyDown(box, {key: 'ArrowRight', code: 'ArrowRight', metaKey: true});
  expect(document.activeElement).not.toBe(box);
  await waitFor(() => expect(window.location.search).not.toContain('item=berserk'));
  const put=global.fetch.mock.calls.find(([u, o]) => String(u).includes('/feedback/berserk') && o && o.method === 'PUT');
  expect(JSON.parse(put[1].body).text).toBe('더 세게 해야 함');
  expect(screen.getByLabelText('피드백').value).toBe('');
});

test('augments regroup by skill and an opened card jumps to a related one', async () => {
  window.history.replaceState(null,'','/?lab&tab=augment');
  render(<CodexLab section="augment"/>);
  // The full augment grid makes role queries slow; text and selector queries keep this test well under the timeout.
  fireEvent.click(screen.getByText('스킬',{selector:'button'}));
  expect(screen.getByText(/^검벽/,{selector:'h1,h2,h3,h4,h5,h6'})).toBeInTheDocument();
  // A two-skill augment is listed under both of its skills.
  expect(screen.getAllByText('성벽 포대',{selector:'b'})).toHaveLength(2);
  expect(localStorage.getItem('codexLab.augmentSort')).toBe('skill');
  fireEvent.click(screen.getByText('수호 구슬',{selector:'b'}));
  fireEvent.click(screen.getAllByText('구슬 성좌',{selector:'.codex-related button'})[0]);
  await waitFor(()=>expect(document.querySelector('[role="dialog"]')).toHaveAttribute('aria-label','구슬 성좌 실전 미리보기'));
  localStorage.removeItem('codexLab.augmentSort');
});

test('release mode shows read-only descriptions without feedback, coeffs, toggles, or stack editors', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=armor');
  render(<CodexLab section="augment" devTools={false} />);
  await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
  expect(screen.queryByLabelText('피드백')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('모션 감소')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('실제 예시')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('자동 시전')).not.toBeInTheDocument();
  expect(screen.queryByRole('group', {name: '증강 스택'})).not.toBeInTheDocument();
  expect(screen.queryByText(/훈련장 상황/)).not.toBeInTheDocument();
  expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/feedback') || String(url).includes('/coeffs'))).toBe(false);
  const dialog = screen.getByRole('dialog');
  expect(dialog.querySelector('.codex-desc-edit')).toBeNull();
  const prevBtn = screen.getByRole('button', {name: '이전 항목'});
  expect(dialog.querySelector('.lab-modal-bar')).not.toContainElement(prevBtn);
  expect(dialog.querySelector('.lab-modal-body')).toContainElement(prevBtn);
});
