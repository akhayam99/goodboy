import { TERMINAL_TAB_METRICS } from './terminalTabMetrics';

type Params = {
  readonly head: number;
  readonly count: number;
};

export const terminalTabWidthOf = ({ head, count }: Params): number => {
  const { floor, max, newTab, frame, gap } = TERMINAL_TAB_METRICS;
  if (count < 1) {
    return max;
  }
  const room = head - newTab - frame - gap * (count - 1);
  const even = Math.floor(room / count);
  return Math.max(floor, Math.min(max, even));
};
