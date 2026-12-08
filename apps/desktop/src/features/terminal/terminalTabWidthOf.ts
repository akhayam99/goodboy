const TERMINAL_TAB_WIDTH_PX = { floor: 64, max: 160 } as const;

const NEW_TAB_PX = 28;
const STRIP_FRAME_PX = 4;
const TAB_GAP_PX = 2;

type Params = {
  readonly head: number;
  readonly count: number;
};

export const terminalTabWidthOf = ({ head, count }: Params): number => {
  if (count < 1) {
    return TERMINAL_TAB_WIDTH_PX.max;
  }
  const room = head - NEW_TAB_PX - STRIP_FRAME_PX - TAB_GAP_PX * (count - 1);
  const even = Math.floor(room / count);
  return Math.max(TERMINAL_TAB_WIDTH_PX.floor, Math.min(TERMINAL_TAB_WIDTH_PX.max, even));
};
