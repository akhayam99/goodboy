export const FIT_TAB_MIN_PX = 120;
export const FIT_SHOWN_MIN_PX = 148;
export const FIT_PIN_PX = 28;
export const FIT_GAP_PX = 2;
export const FIT_MORE_PX = 76;

type Params = {
  readonly widthPx: number | null;
  readonly pinCount: number;
  readonly tabCount: number;
  readonly hasShownTab: boolean;
  readonly reservedPx: number;
};

type FitsParams = {
  readonly count: number;
  readonly extraPx: number;
};

export type TabFit = {
  readonly visibleCount: number;
  readonly overflowCount: number;
};

export const tabFitOf = ({
  widthPx,
  pinCount,
  tabCount,
  hasShownTab,
  reservedPx,
}: Params): TabFit => {
  if (widthPx === null) {
    return { visibleCount: tabCount, overflowCount: 0 };
  }
  const pinsPx = pinCount * (FIT_PIN_PX + FIT_GAP_PX);
  const shownExtraPx = hasShownTab ? FIT_SHOWN_MIN_PX - FIT_TAB_MIN_PX : 0;
  const fits = ({ count, extraPx }: FitsParams): boolean =>
    pinsPx + count * (FIT_TAB_MIN_PX + FIT_GAP_PX) + shownExtraPx + reservedPx + extraPx <= widthPx;
  if (fits({ count: tabCount, extraPx: 0 })) {
    return { visibleCount: tabCount, overflowCount: 0 };
  }
  const floor = hasShownTab ? 1 : 0;
  let visibleCount = tabCount;
  while (visibleCount > floor && !fits({ count: visibleCount, extraPx: FIT_MORE_PX })) {
    visibleCount -= 1;
  }
  return { visibleCount, overflowCount: tabCount - visibleCount };
};
