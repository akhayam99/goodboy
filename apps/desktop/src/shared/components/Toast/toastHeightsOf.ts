import { TOAST_FULL_HEIGHT_PX } from './toastPlacementOf';

export type ToastHeights = {
  readonly stackHeight: number;
  readonly cardHeight: number;
};

export const TOAST_BASE_HEIGHTS: ToastHeights = {
  stackHeight: TOAST_FULL_HEIGHT_PX,
  cardHeight: TOAST_FULL_HEIGHT_PX,
};

type Params = {
  readonly stack: Element | null;
  readonly known: ToastHeights;
};

export const toastHeightsOf = ({ stack, known }: Params): ToastHeights => {
  if (stack === null) {
    return known;
  }
  const cards = [...stack.children].map((card) => card.getBoundingClientRect().height);
  return {
    stackHeight: Math.max(known.stackHeight, Math.ceil(stack.getBoundingClientRect().height)),
    cardHeight: Math.max(known.cardHeight, ...cards.map((height) => Math.ceil(height))),
  };
};
