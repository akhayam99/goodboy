export const NOW_LABEL_CLEAR_PX = 16;

type Params = {
  readonly hourTop: number;
  readonly nowTop: number | null;
};

export const isHourLabelCoveredOf = ({ hourTop, nowTop }: Params): boolean =>
  nowTop !== null && Math.abs(hourTop - nowTop) < NOW_LABEL_CLEAR_PX;
