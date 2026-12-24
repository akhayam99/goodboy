export type CardFrame = {
  readonly stage: {
    readonly left: number;
    readonly right: number;
    readonly bottom: number;
  } | null;
  readonly dockLeft: number | null;
  readonly viewport: { readonly width: number; readonly height: number };
};

const STAGE_SELECTOR = '[data-main-stage]';
const DOCK_SELECTOR = '[data-dock-pane]';

export const cardFrameOf = (): CardFrame => {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  const element = document.querySelector(STAGE_SELECTOR);
  const rect = element === null ? null : element.getBoundingClientRect();
  const stage =
    rect === null || rect.width === 0
      ? null
      : { left: rect.left, right: rect.right, bottom: rect.bottom };
  const middle = stage === null ? 0 : (stage.left + stage.right) / 2;
  const lefts = Array.from(document.querySelectorAll(DOCK_SELECTOR))
    .map((pane) => pane.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.left > middle)
    .map((box) => box.left);
  return { stage, dockLeft: lefts.length === 0 ? null : Math.min(...lefts), viewport };
};
