import {useEffect, useRef} from 'react';

// 버튼이나 창이 아닌 빈 곳을 누르면 Esc를 누른 것처럼 처리한다.
// 아무것도 열리지 않은 로비에서는 Esc가 로비를 숨기므로 건너뛰고, 게임 중에는 열린 창 바깥만 빈 곳으로 본다.
const BLANK_TAP_SELECTOR = 'main.game-shell, canvas, .lobby-ui, .lobby-layer, .lobby-columns, .lobby-dock-row, .pause-menu-overlay, .review-overlay';

export default function useBlankTapEscape(state) {
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    const onClick = event => {
      if (event.defaultPrevented || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element) || !target.matches(BLANK_TAP_SELECTOR)) return;
      const s = stateRef.current;
      // 게임 중에는 일시정지·리뷰 창의 바깥만 빈 곳으로 본다. 화면이나 HUD 틈을 눌러 멈추지 않게 한다.
      if (s.active && !target.matches('.pause-menu-overlay, .review-overlay')) return;
      const somethingOpen = s.watchingLobbyBattle || s.settingsOpen || s.activeLobbyModal || s.exchangeOpen || s.reviewOpen || s.memo;
      if (!s.active && !somethingOpen) return;
      window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
