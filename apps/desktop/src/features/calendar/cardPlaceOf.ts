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

export type CardPoint = {
  readonly left: number;
  readonly top: number;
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
  readonly origin?: CardPoint;
};

type LocalParams = {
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
const ZERO: CardPoint = { left: 0, top: 0 };

const clampOf = ({ value, low, high }: ClampParams): number =>
  Math.max(low, Math.min(value, Math.max(low, high)));

const localPlaceOf = ({ anchor, bounds: rawBounds, cardHeight }: LocalParams): CardPlace => {
  const bounds: CardSize = {
    width: Math.max(rawBounds.width, 0),
    height: Math.max(rawBounds.height, 0),
  };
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
  const rightmost = bounds.width - CARD_INSET_PX - width;
  if (rightLeft <= rightmost) {
    const left = clampOf({ value: rightLeft, low: CARD_INSET_PX, high: rightmost });
    return { left, top: sideTop, width, maxHeight, isPinned: false };
  }
  if (leftLeft >= CARD_INSET_PX) {
    const left = clampOf({ value: leftLeft, low: CARD_INSET_PX, high: rightmost });
    return { left, top: sideTop, width, maxHeight, isPinned: false };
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

export const cardPlaceOf = ({ anchor, bounds, cardHeight, origin = ZERO }: Params): CardPlace => {
  const place = localPlaceOf({
    anchor: { ...anchor, left: anchor.left - origin.left, top: anchor.top - origin.top },
    bounds,
    cardHeight,
  });
  return { ...place, left: place.left + origin.left, top: place.top + origin.top };
};
