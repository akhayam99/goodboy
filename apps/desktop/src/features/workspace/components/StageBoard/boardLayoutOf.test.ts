// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  BOARD_LANE_GAP_PX,
  BOARD_LANE_MAX_REM,
  BOARD_LANE_MIN_REM,
  BOARD_LANE_SCROLL_MAX_REM,
} from '@goodboy/ui';
import { BOARD_LANE_COUNT, boardLayoutOf } from './boardLayoutOf';

const REM_PX = 15;

const usedPx = ({ laneRem }: { readonly laneRem: number }): number =>
  BOARD_LANE_COUNT * laneRem * REM_PX + (BOARD_LANE_COUNT - 1) * BOARD_LANE_GAP_PX;

describe('boardLayoutOf, the one width of a lane', () => {
  it.each([[712], [992], [1152]])('fits four lanes on a %ipx board, edge to edge', (width) => {
    const { isScrolling, laneRem } = boardLayoutOf({ width, remPx: REM_PX });

    expect(isScrolling).toBe(false);
    expect(usedPx({ laneRem })).toBeCloseTo(width);
  });

  it('gives a 1280 window lanes of 236px', () => {
    expect(boardLayoutOf({ width: 992, remPx: REM_PX }).laneRem * REM_PX).toBeCloseTo(236);
  });

  it('scrolls when a lane would fall under its smallest width', () => {
    const smallest = usedPx({ laneRem: BOARD_LANE_MIN_REM });

    expect(boardLayoutOf({ width: smallest, remPx: REM_PX }).isScrolling).toBe(false);
    expect(boardLayoutOf({ width: smallest - 1, remPx: REM_PX }).isScrolling).toBe(true);
  });

  it('keeps a scrolled lane between its two limits', () => {
    for (let width = 200; width < 678; width += 1) {
      const { laneRem } = boardLayoutOf({ width, remPx: REM_PX });
      expect(laneRem).toBeGreaterThanOrEqual(BOARD_LANE_MIN_REM);
      expect(laneRem).toBeLessThanOrEqual(BOARD_LANE_SCROLL_MAX_REM);
    }
  });

  it('stops growing at the widest lane', () => {
    expect(boardLayoutOf({ width: 2600, remPx: REM_PX }).laneRem).toBe(BOARD_LANE_MAX_REM);
    expect(boardLayoutOf({ width: Number.POSITIVE_INFINITY, remPx: REM_PX }).laneRem).toBe(
      BOARD_LANE_MAX_REM,
    );
  });
});
