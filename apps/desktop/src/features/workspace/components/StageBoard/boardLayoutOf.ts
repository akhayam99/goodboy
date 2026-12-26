import {
  BOARD_LANE_FADE_PX,
  BOARD_LANE_GAP_PX,
  BOARD_LANE_MAX_REM,
  BOARD_LANE_MIN_REM,
  BOARD_LANE_SCROLL_MAX_REM,
} from '@goodboy/ui';

export const BOARD_LANE_COUNT = 4;

const LANES_IN_VIEW = 3;

export type BoardLayout = Readonly<{
  isScrolling: boolean;
  laneRem: number;
}>;

type Params = {
  readonly width: number;
  readonly remPx: number;
};

type FitParams = Params & {
  readonly lanes: number;
};

const fittedRemOf = ({ width, remPx, lanes }: FitParams): number =>
  (width - (lanes - 1) * BOARD_LANE_GAP_PX) / remPx / lanes;

export const boardLayoutOf = ({ width, remPx }: Params): BoardLayout => {
  const fitted = fittedRemOf({ width, remPx, lanes: BOARD_LANE_COUNT });
  if (fitted >= BOARD_LANE_MIN_REM) {
    return { isScrolling: false, laneRem: Math.min(BOARD_LANE_MAX_REM, fitted) };
  }
  const scrolled = fittedRemOf({ width: width - BOARD_LANE_FADE_PX, remPx, lanes: LANES_IN_VIEW });
  return {
    isScrolling: true,
    laneRem: Math.min(BOARD_LANE_SCROLL_MAX_REM, Math.max(BOARD_LANE_MIN_REM, scrolled)),
  };
};
