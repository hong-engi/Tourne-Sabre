// POST /reviews: player reviews. Each accepted review tells the client it earned
// 1 coin; the coin itself is kept client-side.
const crypto = require('crypto');
const express = require('express');
const { reviewStore } = require('../db/reviewStore');

const CATEGORIES = ['bug', 'balance', 'idea', 'other'];
const TEXT_MIN = 10;
const TEXT_MAX = 2000;
const DEVICE_ID = /^[A-Za-z0-9_-]{8,64}$/;

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const num = v => (Number.isFinite(Number(v)) && v !== null && v !== '' && v !== true && v !== false ? Math.round(Number(v) * 100) / 100 : undefined);

function sanitizeRun(run) {
  if (!run || typeof run !== 'object') return undefined;
  const out = {};
  const lv = num(run.lv);
  const sec = num(run.survivalSeconds);
  if (lv !== undefined) out.lv = lv;
  if (sec !== undefined) out.survivalSeconds = sec;
  if (typeof run.difficulty === 'string') out.difficulty = clean(run.difficulty, 24);
  return Object.keys(out).length ? out : undefined;
}

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const first = typeof fwd === 'string' ? fwd.split(',')[0].trim() : '';
  return first || req.ip || '';
}

const hashIp = ip => crypto.createHash('sha256').update(`ts-review:${ip}`).digest('hex').slice(0, 16);

function createReviewsRouter({ store = reviewStore, now = Date.now } = {}) {
  const router = express.Router();
  router.use(express.json({ limit: '16kb' }));
  router.use((err, req, res, next) => {
    if (!err) return next();
    res.status(err.status === 413 ? 413 : 400).json({ ok: false, error: '요청 형식이 올바르지 않습니다.' });
  });

  router.post('/', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const category = body.category;
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId : '';
    const bad = error => res.status(400).json({ ok: false, error });

    if (text.length < TEXT_MIN) return bad(`리뷰는 ${TEXT_MIN}자 이상 적어 주세요.`);
    if (text.length > TEXT_MAX) return bad(`리뷰는 ${TEXT_MAX}자 이하로 적어 주세요.`);
    if (!CATEGORIES.includes(category)) return bad('분류가 올바르지 않습니다.');
    if (!DEVICE_ID.test(deviceId)) return bad('기기 식별 정보가 올바르지 않습니다.');

    const t = now();
    const ipHash = hashIp(clientIp(req));
    if (await store.hasText(deviceId, text)) {
      return bad('이미 보낸 것과 같은 리뷰입니다.');
    }

    try {
      const id = await store.add({
        text,
        category,
        nickname: clean(body.nickname, 24),
        deviceId,
        ipHash,
        version: clean(body.version, 24),
        run: sanitizeRun(body.run),
        userAgent: clean(req.headers['user-agent'], 200),
        createdAt: new Date(t),
        status: 'new',
      });
      res.json({ ok: true, id, coins: 1 });
    } catch (err) {
      console.error('Reviews: could not store a review:', err.message);
      res.status(500).json({ ok: false, error: '리뷰를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
    }
  });

  return router;
}

module.exports = createReviewsRouter;
module.exports.createReviewsRouter = createReviewsRouter;
module.exports.CATEGORIES = CATEGORIES;
