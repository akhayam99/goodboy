import { TOAST_GUTTER_PX, TOAST_WIDTH_PX } from './toastPlacementOf';

type Params = {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly composer: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
  };
  readonly gap: number;
};

export const toastLiftOf = ({
  viewportWidth,
  viewportHeight,
  composer,
  gap,
}: Params): number | null => {
  if (composer.bottom <= composer.top || composer.top < viewportHeight / 2) {
    return null;
  }
  const columnLeft = viewportWidth - TOAST_GUTTER_PX - TOAST_WIDTH_PX;
  const columnRight = viewportWidth - TOAST_GUTTER_PX;
  const overlap = Math.min(composer.right, columnRight) - Math.max(composer.left, columnLeft);
  if (overlap <= TOAST_GUTTER_PX) {
    return null;
  }
  return Math.round(viewportHeight - composer.top + gap);
};
