export type BrowserTabForm = 'titles' | 'icons' | 'scroll';

export const TITLE_TAB_MIN_PX = 96;
export const ICON_TAB_PX = 28;
export const TAB_GAP_PX = 2;
const GROUP_EXTRA_PX = 48;
export const PILL_MIN_PX = 160;
export const FIELD_ROOM_PX = 288;

type Params = {
  readonly widthPx: number | null;
  readonly pinCount: number;
  readonly tabCount: number;
  readonly groupCount: number;
  readonly isFieldShown: boolean;
};

type NeedParams = Omit<Params, 'widthPx'> & {
  readonly tabPx: number;
};

const needPx = ({ pinCount, tabCount, groupCount, isFieldShown, tabPx }: NeedParams): number => {
  const slotPx = isFieldShown ? FIELD_ROOM_PX : PILL_MIN_PX;
  const pinsPx = pinCount * (ICON_TAB_PX + TAB_GAP_PX);
  const tabsPx = tabCount * (tabPx + TAB_GAP_PX);
  return pinsPx + tabsPx + groupCount * GROUP_EXTRA_PX + slotPx;
};

export const browserTabFormOf = ({
  widthPx,
  pinCount,
  tabCount,
  groupCount,
  isFieldShown,
}: Params): BrowserTabForm => {
  if (widthPx === null) {
    return 'titles';
  }
  const shape = { pinCount, tabCount, groupCount, isFieldShown };
  if (needPx({ ...shape, tabPx: TITLE_TAB_MIN_PX }) <= widthPx) {
    return 'titles';
  }
  if (needPx({ ...shape, tabPx: ICON_TAB_PX }) <= widthPx) {
    return 'icons';
  }
  return 'scroll';
};
