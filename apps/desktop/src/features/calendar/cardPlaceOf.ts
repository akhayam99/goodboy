import { CAL_CARD_PX } from '@goodboy/ui';

export type CardBox = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type CardSize = {
  readonly width: number;
  readonly height: number;
};

export type CardPlace = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly maxHeight: number;
  readonly isPinned: boolean;
};

type Params = {
  readonly anchor: CardBox;
  readonly bounds: CardSize;
  readonly cardHeight: number;
};

type ClampParams = {
  readonly value: number;
  readonly low: number;
  readonly high: number;
};

export const CARD_INSET_PX = 12;
export const CARD_PINNED_UNDER_PX = 520;
const GAP_PX = 8;

const clampOf = ({ value, low, high }: ClampParams): number =>
  Math.max(low, Math.min(value, Math.max(low, high)));

export const cardPlaceOf = ({ anchor, bounds, cardHeight }: Params): CardPlace => {
  const maxHeight = Math.max(bounds.height - 2 * CARD_INSET_PX, 0);
  const height = Math.min(cardHeight, maxHeight);
  const lowestTop = bounds.height - CARD_INSET_PX - height;
  if (bounds.width < CARD_PINNED_UNDER_PX) {
    return {
      left: CARD_INSET_PX,
      top: clampOf({ value: lowestTop, low: CARD_INSET_PX, high: lowestTop }),
      width: bounds.width - 2 * CARD_INSET_PX,
      maxHeight,
      isPinned: true,
    };
  }
  const width = Math.min(CAL_CARD_PX, bounds.width - 2 * CARD_INSET_PX);
  const rightLeft = anchor.left + anchor.width + GAP_PX;
  const leftLeft = anchor.left - GAP_PX - width;
  const sideTop = clampOf({ value: anchor.top, low: CARD_INSET_PX, high: lowestTop });
  if (rightLeft + width <= bounds.width - CARD_INSET_PX) {
    return { left: rightLeft, top: sideTop, width, maxHeight, isPinned: false };
  }
  if (leftLeft >= CARD_INSET_PX) {
    return { left: leftLeft, top: sideTop, width, maxHeight, isPinned: false };
  }
  const below = anchor.top + anchor.height + GAP_PX;
  const above = anchor.top - GAP_PX - height;
  const top = below + height <= bounds.height - CARD_INSET_PX ? below : above;
  return {
    left: clampOf({
      value: anchor.left,
      low: CARD_INSET_PX,
      high: bounds.width - CARD_INSET_PX - width,
    }),
    top: clampOf({ value: top, low: CARD_INSET_PX, high: lowestTop }),
    width,
    maxHeight,
    isPinned: false,
  };
};
