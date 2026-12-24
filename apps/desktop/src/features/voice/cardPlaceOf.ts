const GUTTER = 16;
const MIN_COLUMN = 420;

export type CardPlace = {
  readonly right: number;
  readonly bottom: number;
};

type Stage = {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
};

type Params = {
  readonly stage: Stage | null;
  readonly dockLeft: number | null;
  readonly viewport: { readonly width: number; readonly height: number };
  readonly isMaximized: boolean;
};

export const cardPlaceOf = ({
  stage,
  dockLeft,
  viewport,
  isMaximized,
}: Params): CardPlace | null => {
  if (isMaximized) {
    return null;
  }
  const left = stage?.left ?? 0;
  const edge = Math.min(stage?.right ?? viewport.width, dockLeft ?? viewport.width);
  if (edge - left < MIN_COLUMN) {
    return null;
  }
  return {
    right: viewport.width - edge + GUTTER,
    bottom: viewport.height - (stage?.bottom ?? viewport.height) + GUTTER,
  };
};
