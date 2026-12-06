export const RELEASES = JSON.parse(process.env.REACT_APP_RELEASES || '[]');
export const GAME_VERSION = RELEASES[0]?.version ?? '';
