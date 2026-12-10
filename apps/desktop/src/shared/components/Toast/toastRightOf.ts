export const TOAST_GUTTER_PX = 16;

export const TOAST_WIDTH_PX = 360;

export type ToastRect = {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
};

type Params = {
  readonly viewportWidth: number;
  readonly stack: Pick<ToastRect, 'top' | 'bottom'>;
  readonly views: ReadonlyArray<ToastRect>;
};

type UnderParams = {
  readonly view: ToastRect;
  readonly column: ToastRect;
};

const isUnder = ({ view, column }: UnderParams): boolean =>
  view.left < column.right &&
  view.right > column.left &&
  view.top < column.bottom &&
  view.bottom > column.top;

export const toastRightOf = ({ viewportWidth, stack, views }: Params): number => {
  const column: ToastRect = {
    left: viewportWidth - TOAST_GUTTER_PX - TOAST_WIDTH_PX,
    right: viewportWidth - TOAST_GUTTER_PX,
    top: stack.top,
    bottom: stack.bottom,
  };
  return views
    .filter((view) => isUnder({ view, column }))
    .reduce(
      (right, view) => Math.max(right, Math.round(viewportWidth - view.left) + TOAST_GUTTER_PX),
      TOAST_GUTTER_PX,
    );
};
