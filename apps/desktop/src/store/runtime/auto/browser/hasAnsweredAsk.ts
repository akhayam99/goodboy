import type { AppStore } from '../../../store';

type Params = {
  readonly now: AppStore['browserLends'];
  readonly before: AppStore['browserLends'];
};

type AsksParams = {
  readonly lends: AppStore['browserLends'];
};

const asksOf = ({ lends }: AsksParams): ReadonlyArray<string> =>
  Object.values(lends).flatMap((tabs) =>
    Object.values(tabs).flatMap(({ tabId, ask }) => (ask === null ? [] : [`${tabId} ${ask.id}`])),
  );

export const hasAnsweredAsk = ({ now, before }: Params): boolean => {
  if (now === before) {
    return false;
  }
  const open = new Set(asksOf({ lends: now }));
  return asksOf({ lends: before }).some((ask) => !open.has(ask));
};
