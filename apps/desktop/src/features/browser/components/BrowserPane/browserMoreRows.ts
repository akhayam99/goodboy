export type BrowserMoreOff = {
  readonly isOpenOutsideOff: boolean;
  readonly isCopyAddressOff: boolean;
  readonly isDuplicateOff: boolean;
  readonly isClearDataOff: boolean;
  readonly isInspectOff: boolean;
  readonly isWidthOff: boolean;
  readonly isCloseTabOff: boolean;
};

type Params = {
  readonly hasAddress: boolean;
  readonly hasTab: boolean;
  readonly hasView: boolean;
  readonly isPinShown: boolean;
  readonly canOpenOutside: boolean;
};

export const browserMoreOffOf = ({
  hasAddress,
  hasTab,
  hasView,
  isPinShown,
  canOpenOutside,
}: Params): BrowserMoreOff => ({
  isOpenOutsideOff: !canOpenOutside,
  isCopyAddressOff: !hasAddress,
  isDuplicateOff: !hasAddress,
  isClearDataOff: !hasView,
  isInspectOff: !hasTab,
  isWidthOff: !hasTab,
  isCloseTabOff: !hasTab || isPinShown,
});
