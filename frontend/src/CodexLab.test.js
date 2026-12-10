import React from 'react';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import CodexLab from './CodexLab';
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

test('opening an augment sends its id and loadout to the training engine', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=berserk');
  render(<CodexLab section="augment" />);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  expect(steps[0].url).toContain('/codex/berserk/step');
  expect(steps[0].body.setup.augments).toContain('berserk');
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

test('a touch cast reaches the training engine as a spell request', async () => {
  window.history.replaceState(null, '', '/?lab&tab=spell&item=ignite&touch');
  render(<CodexLab section="spell" devTools={false} />);
  fireEvent.click(screen.getByLabelText('자동 시전'));
  const pad=screen.getByRole('region', {name: '전투 스킬'});
  const spell=await within(pad).findByRole('button', {name: `D ${item('ignite').name}`});
  steps.length=0;
  fireEvent.click(spell);
  await waitFor(() => expect(steps.some(step => step.body?.spellCasts?.includes('ignite'))).toBe(true));
});

test('increasing a training stack adds one copy to the engine loadout', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=armor');
  render(<CodexLab section="augment" />);
  await waitFor(() => expect(steps.length).toBeGreaterThan(0));
  const previous = steps.at(-1).body.setup.augments;
  steps.length = 0;
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByRole('button', {name: '스택 증가'}));
  await waitFor(() => expect(steps.at(-1)?.body.setup.augments).toEqual([...previous, 'armor']));
});

test('Cmd+arrow saves focused feedback under the item being left', async () => {
  window.history.replaceState(null, '', '/?lab&tab=augment&item=berserk');
  render(<CodexLab section="augment" />);
  const box = within(screen.getByRole('dialog')).getByLabelText('피드백');
  box.focus();
  fireEvent.change(box, {target: {value: '더 세게 해야 함'}});
  fireEvent.keyDown(box, {key: 'ArrowRight', code: 'ArrowRight', metaKey: true});
  expect(box).not.toHaveFocus();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/feedback/berserk'),
    expect.objectContaining({method: 'PUT', body: expect.stringContaining('더 세게 해야 함')}),
  ));
});
