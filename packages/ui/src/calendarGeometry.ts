export const CAL_HOUR_PX = 52;

export const CAL_GUTTER_PX = 52;

export const CAL_COL_MIN_PX = 112;

export const CAL_LANE_MIN_PX = 76;

export const CAL_BLOCK_MIN_PX = 22;

export const CAL_MORE_PX = 30;

export const CAL_RAIL_PX = 200;

export const CAL_RAIL_GAP_PX = 16;

export const CAL_CARD_PX = 360;

export const CAL_DAY_MAX_PX = 880;

const RAIL_MIN_CONTENT_PX = 1052;

const SEVEN_MIN_CONTENT_PX = 836;

const FIVE_MIN_CONTENT_PX = 612;

const ONE_MAX_CONTENT_PX = 400;

const WEEK_LANES_MAX = 2;

const DAY_LANES_MAX = 4;

export type CalendarSpan = 'week' | 'day';

export type CalendarDaysShown = 1 | 3 | 5 | 7;

export type CalendarFit = {
  readonly days: CalendarDaysShown;
  readonly hasRail: boolean;
  readonly lanesMax: number;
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
  const hasRail = contentWidth >= RAIL_MIN_CONTENT_PX;
  if (span === 'day') {
    return { days: 1, hasRail, lanesMax: DAY_LANES_MAX };
  }
  const railWidth = hasRail ? CAL_RAIL_PX + CAL_RAIL_GAP_PX : 0;
  return {
    days: daysOf({ contentWidth, gridWidth: contentWidth - railWidth }),
    hasRail,
    lanesMax: WEEK_LANES_MAX,
  };
};
