// 팝업 여닫기 (docs/POPUP_MOTION.md): 창은 clip-path 사각형으로 커지고 줄어들 뿐, 내용물은 늘이거나 찌그러뜨리지 않는다.
export const POPUP_OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const POPUP_CLOSE_EASING = 'cubic-bezier(0.32, 0, 0.2, 1)';
// 창 테두리(그림자)가 잘리지 않게 다 열렸을 때는 바깥으로 조금 더 보여 준다.
const OPEN_CLIP = 'inset(-16px -16px -16px -16px)';

// 작은 상자(card)의 자리·크기에 맞춘, 창(panel)의 이동과 잘라 보이기.
function cardBox(card, panel) {
  const dx = (card.left + card.width / 2) - (panel.left + panel.width / 2);
  const dy = (card.top + card.height / 2) - (panel.top + panel.height / 2);
  const ix = Math.max(0, (panel.width - card.width) / 2);
  const iy = Math.max(0, (panel.height - card.height) / 2);
  return { transform: `translate(${dx}px, ${dy}px)`, clipPath: `inset(${iy}px ${ix}px ${iy}px ${ix}px)` };
}

// 카드에서 펼치기: 로비 카드 자리에서 창 자리로 넓어진다.
export function cardRevealFrames(card, panel, fromOpacity = 0.65) {
  return [
    { ...cardBox(card, panel), opacity: fromOpacity },
    { transform: 'translate(0px, 0px)', clipPath: OPEN_CLIP, opacity: 1 },
  ];
}

// 거꾸로: 창이 로비 카드 자리로 좁아지며 옅어진다.
export function cardCollapseFrames(panel, card) {
  return [
    { transform: 'translate(0px, 0px)', clipPath: OPEN_CLIP, opacity: 1 },
    { ...cardBox(card, panel), opacity: 0.2 },
  ];
}
