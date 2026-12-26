export const CAL_HOUR_PX = 64;

export const CAL_GUTTER_PX = 52;

export const CAL_COL_MIN_PX = 112;

export const CAL_LANE_MIN_PX = 240;

export const CAL_BLOCK_MIN_PX = 20;

export const CAL_MORE_WIDE_PX = 26;

export const CAL_MORE_NARROW_PX = 20;

export const CAL_MORE_HEIGHT_PX = 20;

export const CAL_MORE_GAP_PX = 4;

export const CAL_LINE_HEIGHT_PX = 22;

export const CAL_LINE_MINUTES = Math.ceil((CAL_LINE_HEIGHT_PX / CAL_HOUR_PX) * 60);

export const CAL_LINE_BESIDE_PX = 24;

export const CAL_LINE_BESIDE_WIDE_PX = 220;

export const CAL_LINE_WIDE_COLUMN_PX = 480;

export const CAL_STACK_OFFSET_PX = 16;

export const CAL_STACK_OFFSET_NARROW_PX = 6;

export const CAL_STACK_DROP_PX = 24;

export const CAL_STACK_MAX = 2;

export const CAL_NARROW_COLUMN_PX = 140;

export const CAL_MORE_POPOVER_PX = 328;

export const CAL_DAY_MAX_PX = 880;

const SEVEN_MIN_CONTENT_PX = 836;

const FIVE_MIN_CONTENT_PX = 612;

const ONE_MAX_CONTENT_PX = 400;

const WEEK_LANES_MAX = CAL_STACK_MAX;

const DAY_LANES_MAX = 4;

export type CalendarSpan = 'week' | 'day';

export type CalendarDaysShown = 1 | 3 | 5 | 7;

export type CalendarOverlap = 'stack' | 'lanes';

export type CalendarFit = {
  readonly days: CalendarDaysShown;
  readonly lanesMax: number;
  readonly overlap: CalendarOverlap;
};

type FitParams = {
  readonly contentWidth: number;
  readonly span: CalendarSpan;
};

type DaysParams = {
  readonly contentWidth: number;
  readonly gridWidth: number;
};

const daysOf = ({ contentWidth, gridWidth }: DaysParams): CalendarDaysShown => {
  if (contentWidth < ONE_MAX_CONTENT_PX) {
    return 1;
  }
  if (contentWidth < FIVE_MIN_CONTENT_PX) {
    return 3;
  }
  return gridWidth < SEVEN_MIN_CONTENT_PX ? 5 : 7;
};

export const calendarFitOf = ({ contentWidth, span }: FitParams): CalendarFit => {
  if (span === 'day') {
    return { days: 1, lanesMax: DAY_LANES_MAX, overlap: 'lanes' };
  }
  return {
    days: daysOf({ contentWidth, gridWidth: contentWidth }),
    lanesMax: WEEK_LANES_MAX,
    overlap: 'stack',
  };
};
