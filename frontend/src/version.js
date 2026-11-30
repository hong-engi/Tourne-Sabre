// Game version label. Single source: "version" in frontend/package.json,
// passed in at build time through frontend/.env (REACT_APP_VERSION).
export const GAME_VERSION = process.env.REACT_APP_VERSION || '';
