type SizeTarget = {
  readonly cols: number;
  readonly rows: number;
};

type Params = {
  readonly size: () => SizeTarget;
  readonly resize: (cols: number, rows: number) => void;
};

export const nudgeTerminalSize = ({ size, resize }: Params): (() => void) => {
  let frame = 0;
  frame = window.requestAnimationFrame(() => {
    const first = size();
    if (first.rows < 2) {
      return;
    }
    resize(first.cols, first.rows - 1);
    frame = window.requestAnimationFrame(() => {
      const last = size();
      resize(last.cols, last.rows);
    });
  });
  return () => window.cancelAnimationFrame(frame);
};
