import type { CSSProperties } from 'react';
import { PANE_RHYTHM } from '@goodboy/ui';
import { BOARD_LANE_COUNT, type BoardLayout } from './boardLayoutOf';

type Params = {
  readonly layout: BoardLayout;
};

type LaneColumns = Readonly<{
  className: string;
  style: CSSProperties | undefined;
}>;

export const laneColumnsOf = ({ layout }: Params): LaneColumns =>
  layout.isScrolling
    ? {
        className: PANE_RHYTHM.board.lanesScroll,
        style: { gridTemplateColumns: `repeat(${BOARD_LANE_COUNT},${layout.laneRem}rem)` },
      }
    : { className: PANE_RHYTHM.board.lanes, style: undefined };
