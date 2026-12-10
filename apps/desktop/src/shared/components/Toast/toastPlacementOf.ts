export const TOAST_GUTTER_PX = 16;

export const TOAST_WIDTH_PX = 360;

export const TOAST_TOP_PX = 8;

export const TOAST_GAP_PX = 8;

export const TOAST_FULL_HEIGHT_PX = 100;

export const TOAST_CONDENSED_HEIGHT_PX = 76;

export type ToastRect = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

export type ToastPlacement =
  | { readonly kind: 'corner' }
  | { readonly kind: 'left'; readonly right: number }
  | { readonly kind: 'top'; readonly maxCards: number; readonly isCondensed: boolean }
  | { readonly kind: 'cover' };

type Params = {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly bottom: number;
  readonly stackHeight: number;
  readonly cardHeight: number;
  readonly views: ReadonlyArray<ToastRect>;
};

type CornerParams = Omit<Params, 'views' | 'cardHeight'>;

const cornerOf = ({
  viewportWidth,
  viewportHeight,
  bottom,
  stackHeight,
}: CornerParams): ToastRect => ({
  left: viewportWidth - TOAST_GUTTER_PX - TOAST_WIDTH_PX,
  right: viewportWidth - TOAST_GUTTER_PX,
  top: viewportHeight - bottom - stackHeight,
  bottom: viewportHeight - bottom,
});

type UnderParams = {
  readonly view: ToastRect;
  readonly corner: ToastRect;
};

const isUnder = ({ view, corner }: UnderParams): boolean =>
  view.left < corner.right &&
  view.right > corner.left &&
  view.top < corner.bottom &&
  view.bottom > corner.top;

export const toastPlacementOf = ({
  viewportWidth,
  viewportHeight,
  bottom,
  stackHeight,
  cardHeight,
  views,
}: Params): ToastPlacement => {
  const corner = cornerOf({ viewportWidth, viewportHeight, bottom, stackHeight });
  const under = views.filter((view) => isUnder({ view, corner }));
  if (under.length === 0) {
    return { kind: 'corner' };
  }
  const leftEdge = Math.min(...under.map((view) => view.left));
  const sideRoom = leftEdge - TOAST_WIDTH_PX - 2 * TOAST_GUTTER_PX;
  if (sideRoom >= 0) {
    return { kind: 'left', right: Math.round(viewportWidth - leftEdge) + TOAST_GUTTER_PX };
  }
  const room = Math.min(...under.map((view) => view.top)) - TOAST_TOP_PX - TOAST_GAP_PX;
  const fullCount = Math.floor((room + TOAST_GAP_PX) / (cardHeight + TOAST_GAP_PX));
  if (fullCount >= 1) {
    return { kind: 'top', maxCards: fullCount, isCondensed: false };
  }
  if (room >= TOAST_CONDENSED_HEIGHT_PX) {
    return { kind: 'top', maxCards: 1, isCondensed: true };
  }
  return { kind: 'cover' };
};
