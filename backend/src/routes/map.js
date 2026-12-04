const express = require('express');
const itemdb = require('../db/itemdb');
const playerdb = require('../db/playerdb');
const router = express.Router();
const { arenaFor, createPveArena, handleAttack, stateForPlayer } = require('../game/runtime');
const { BOSSES } = require('../game/bestiary');
const progression = require('../game/progression');
const { playLog } = require('../game/playLog');

router.get('/enemy', (req, res) => {
  const id = req.query.id;
  if (!id) return res.status(400).json({ error: 'Player id is required.' });
  const state = stateForPlayer(id, Date.now());
  if (!state) return res.status(404).json({ error: 'Active PvE player not found.' });
  res.json(state);
});

router.post('/enemy/attack', (req, res) => {
  try {
    res.json(handleAttack(req.body, Date.now()));
  } catch (err) {
    res.status(400).json({ error: 'Invalid attack' });
  }
});

router.post('/player/:id/spell', (req, res) => {
  try {
    const row = progression.castSpellSync(req.params.id, req.body && req.body.spell, arenaFor(req.params.id));
    playLog.spell(req.params.id, req.body && req.body.spell);
    res.json(row);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Playtest memo from the pause screen (typed). Dev only.
// Client render-loop exceptions, so phone-only failures show up in the server log.
let clientErrorCount = 0;
router.post('/client-error', (req, res) => {
  const body = req.body || {};
  const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
  if (clientErrorCount++ < 500) {
    console.error('Client frame error:', JSON.stringify({
      player: clip(body.player, 40), threat: body.threat, lv: body.lv,
      message: clip(body.message, 300), stack: clip(body.stack, 1500), ua: clip(body.ua, 200),
    }));
  }
  res.status(204).end();
});

router.post('/player/:id/memo', (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'Memos are disabled in production' });
  const body = req.body || {};
  const ctx = body.ctx && typeof body.ctx === 'object' ? body.ctx : {};
  const pick = {};
  for (const k of ['mode', 'threat', 'lv', 'hp', 'hpmax', 'combatSec', 'screen', 'offer']) if (ctx[k] !== undefined) pick[k] = ctx[k];
  if (Array.isArray(ctx.pickedAugments) && ctx.pickedAugments.length) pick.pickedAugments = ctx.pickedAugments.slice(0, 60).map(id => String(id).slice(0, 60));
  // Screenshot of the game canvas taken when the memo opened (data URL).
  let shot = null;
  const m = typeof body.screenshot === 'string' && /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(body.screenshot);
  if (m) shot = { ext: m[1] === 'png' ? 'png' : 'jpg', data: Buffer.from(m[2], 'base64') };
  const row = playLog.memo(req.params.id, body.text, pick, Date.now(), shot);
  if (!row) return res.status(400).json({ error: 'Empty memo' });
  res.json({ ok: true, t: row.t, screenshot: row.screenshot || null });
});

// Dev-only debug console: jump this player's PvE run to a boss. Refused in
// production builds and for anything but a request from this machine.
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
router.post('/player/:id/debug/boss', (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.status(403).json({ error: 'Debug console is disabled in production' });
  if (!LOOPBACK.has(req.socket.remoteAddress)) return res.status(403).json({ error: 'Debug console is localhost only' });
  const p = playerdb.get(req.params.id);
  if (!p || p.hp <= 0) return res.status(404).json({ error: '플레이 중이 아닙니다' });
  if (p.mode === 'pvp') return res.status(400).json({ error: 'PvE에서만 쓸 수 있습니다' });
  if (p.tutorial && !p.tutorialFinished) return res.status(400).json({ error: '튜토리얼이 끝난 뒤 사용할 수 있습니다.' });
  const order = Math.max(1, Math.floor(Number(req.body && req.body.boss) || 1));
  const threat = order * 5;
  const arena = arenaFor(p._id);
  const bossType = order <= BOSSES.length ? BOSSES[order - 1] : undefined;
  if (!arena.debugJumpTo(threat, Date.now(), bossType)) return res.status(400).json({ error: 'PvE 방이 아닙니다' });
  // Earlier bosses' rewards (one gold+ pick each), once.
  while ((p.bonusAugments || 0) < order - 1) progression.grantBossChoiceSync(p._id);
  res.json({ ok: true, threat, bonusAugments: p.bonusAugments || 0 });
});

router.post('/augment/reroll', (req, res) => {
  try {
    res.json(progression.rerollSync(req.body.id, req.body.index));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/augment', (req, res) => {
  try {
    res.json(progression.chooseSync(req.body.id, req.body.augment));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/item', (req, res) => {
  res.json(itemdb.list());
});

router.get('/player/:id', (req, res) => {
  res.json(playerdb.get(req.params.id));
});

router.post('/player/:id/tutorial/finish', (req, res) => {
  try {
    res.json(progression.playerRecord(progression.finishTutorialSync(req.params.id)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/player', (req, res) => {
  res.json(playerdb.list());
});

router.post('/item/add', (req, res) => {
  res.json(itemdb.addSync(req.body, { notify: true }));
});

router.post('/test', (req, res) => {
  console.log('testing...');
  res.status(200).send();
});

router.post('/player/add', (req, res) => {
  if (req.body && req.body.mode === 'pvp') return res.status(400).json({ error: 'PvP mode is no longer available.' });
  const newItem = playerdb.addSync(req.body);
  createPveArena(newItem._id, newItem.easy);
  playLog.start(newItem);
  res.json(newItem);
});

router.post('/player/update', (req, res) => {
  const row = progression.syncSync(req.body);
  const arena = row && arenaFor(row._id);
  res.json(row ? {...row, debuffs: arena?.playerDebuffs(row, Date.now()) ?? null} : row);
});

router.delete('/all', (req, res) => {
  playerdb.clear();
  itemdb.clear();
  res.status(200).send();
});

router.delete('/player/:id/delete', (req, res) => {
  playLog.end(req.params.id, 'delete');
  playerdb.removeSync(req.params.id);
  res.status(200).send();
});

router.post('/item/ate', (req, res) => {
  const newItem = itemdb.updateSync(req.body, { notify: true });
  res.json(newItem);
});

router.delete('/player/:id/kill', (req, res) => {
  playLog.end(req.params.id, req.query.reason === 'quit' ? 'quit' : 'kill');
  playerdb.removeSync(req.params.id);
  res.status(200).send();
});

module.exports = router;
