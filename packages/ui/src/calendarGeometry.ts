export const CAL_HOUR_PX = 52;

export const CAL_GUTTER_PX = 52;

export const CAL_COL_MIN_PX = 112;

export const CAL_LANE_MIN_PX = 64;

export const CAL_MORE_PX = 30;

export const CAL_RAIL_PX = 200;

export const CAL_RAIL_GAP_PX = 16;

export const CAL_CARD_PX = 360;

export const CAL_WEEKEND_HALF = 0.5;

export const CAL_DAY_MAX_PX = 880;

const RAIL_MIN_CONTENT_PX = 1052;

const SEVEN_FULL_MIN_CONTENT_PX = 836;

const SEVEN_HALF_MIN_CONTENT_PX = 724;

const FIVE_MIN_CONTENT_PX = 612;

const ONE_MAX_CONTENT_PX = 400;

const WEEK_LANES_MAX = 2;

const DAY_LANES_MAX = 4;

export type CalendarSpan = 'week' | 'day';

export type CalendarDaysShown = 1 | 3 | 5 | 7;

export type CalendarFit = {
  readonly days: CalendarDaysShown;
  readonly hasRail: boolean;
  readonly weekendShare: number;
  readonly lanesMax: number;
  readonly isWeekendFolded: boolean;
};

type FitParams = {
  readonly contentWidth: number;
  readonly hasWeekendEvents: boolean;
  readonly span: CalendarSpan;
};

export const calendarFitOf = ({ contentWidth, hasWeekendEvents, span }: FitParams): CalendarFit => {
  const hasRail = contentWidth >= RAIL_MIN_CONTENT_PX;
  if (span === 'day') {
    return {
      days: 1,
      hasRail,
      weekendShare: 1,
      lanesMax: DAY_LANES_MAX,
      isWeekendFolded: false,
    };
  }
  const shared = { hasRail, lanesMax: WEEK_LANES_MAX };
  const railWidth = hasRail ? CAL_RAIL_PX + CAL_RAIL_GAP_PX : 0;
  const gridWidth = contentWidth - railWidth;
  if (contentWidth < ONE_MAX_CONTENT_PX) {
    return { ...shared, days: 1, weekendShare: 1, isWeekendFolded: false };
  }
  if (contentWidth < FIVE_MIN_CONTENT_PX) {
    return { ...shared, days: 3, weekendShare: 1, isWeekendFolded: false };
  }
  if (gridWidth < SEVEN_HALF_MIN_CONTENT_PX) {
    return { ...shared, days: 5, weekendShare: 0, isWeekendFolded: hasWeekendEvents };
  }
  if (gridWidth < SEVEN_FULL_MIN_CONTENT_PX) {
    return { ...shared, days: 7, weekendShare: CAL_WEEKEND_HALF, isWeekendFolded: false };
  }
  return {
    ...shared,
    days: 7,
    weekendShare: hasWeekendEvents ? 1 : CAL_WEEKEND_HALF,
    isWeekendFolded: false,
  };
};

type LanesParams = {
  readonly columnWidth: number;
  readonly lanesMax: number;
};

export const calendarLanesOf = ({ columnWidth, lanesMax }: LanesParams): number =>
  Math.max(1, Math.min(lanesMax, Math.floor((columnWidth - CAL_MORE_PX) / CAL_LANE_MIN_PX)));
