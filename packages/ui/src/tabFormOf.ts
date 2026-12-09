export type TabForm = 'titles' | 'icons' | 'scroll';

export const TITLE_TAB_MIN_PX = 96;
export const ICON_TAB_PX = 28;
export const TAB_GAP_PX = 2;
export const GROUP_EXTRA_PX = 48;

type Params = {
  readonly widthPx: number | null;
  readonly pinCount: number;
  readonly tabCount: number;
  readonly groupCount: number;
  readonly reservedPx: number;
};

type NeedParams = Omit<Params, 'widthPx'> & {
  readonly tabPx: number;
};

const needPx = ({ pinCount, tabCount, groupCount, reservedPx, tabPx }: NeedParams): number => {
  const pinsPx = pinCount * (ICON_TAB_PX + TAB_GAP_PX);
  const tabsPx = tabCount * (tabPx + TAB_GAP_PX);
  return pinsPx + tabsPx + groupCount * GROUP_EXTRA_PX + reservedPx;
};

export const tabFormOf = ({
  widthPx,
  pinCount,
  tabCount,
  groupCount,
  reservedPx,
}: Params): TabForm => {
  if (widthPx === null) {
    return 'titles';
  }
  const shape = { pinCount, tabCount, groupCount, reservedPx };
  if (needPx({ ...shape, tabPx: TITLE_TAB_MIN_PX }) <= widthPx) {
    return 'titles';
  }
  if (needPx({ ...shape, tabPx: ICON_TAB_PX }) <= widthPx) {
    return 'icons';
  }
  return 'scroll';
};
