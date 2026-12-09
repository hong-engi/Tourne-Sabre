// Codes typed into the settings menu. redeemCode answers {ok, label, icons} for the reward shower.
const { isAlmighty, toggleAlmighty } = require('./almighty');
const { addCoins, getCoins } = require('./coins');
const { addCurrencies, getWallet, unlockByCode } = require('./metaStore');

const ALL_ICONS = ['coins', 'shards', 'seals', 'essences'];
const MULTIPLY_CAP = 1000000;

const CODES = {
  almighty: async () => {
    const on = toggleAlmighty();
    return { ok: true, label: on ? '무한 재화' : '무한 재화 해제', icons: on ? ALL_ICONS : [] };
  },
  all10x: async () => {
    if (isAlmighty()) return { ok: false, label: '무한 재화 중에는 쓸 수 없습니다.' };
    const wallet = getWallet();
    const extra = value => Math.min(MULTIPLY_CAP, Math.max(0, Math.floor(value)) * 9);
    addCoins(extra(getCoins()));
    addCurrencies({ shards: extra(wallet.shards), seals: extra(wallet.seals), essences: extra(wallet.essences) });
    return { ok: true, label: '모든 재화 10배', icons: ALL_ICONS };
  },
  allunlock: async () => {
    const done = await unlockByCode('allunlock');
    return { ok: done, label: done ? '모두 해금' : '해금하지 못했습니다.' };
  },
  unlockskin: async () => {
    const done = await unlockByCode('unlockskin');
    return { ok: done, label: done ? '모든 검 스킨 해금' : '검 스킨을 해금하지 못했습니다.' };
  },
  givememoney: async () => {
    addCoins(100);
    addCurrencies({ shards: 1000, seals: 100, essences: 100 });
    return { ok: true, label: '코인 +100 · 결정 +1000 · 인장·정수 각 +100', icons: ALL_ICONS };
  },
};

async function redeemCode(raw) {
  const handler = CODES[String(raw || '').trim().toLowerCase()];
  if (!handler) return { ok: false, label: '알 수 없는 코드입니다.' };
  return handler();
}

module.exports = { redeemCode };
