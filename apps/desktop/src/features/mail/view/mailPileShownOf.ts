import type { MailBoardPile, MailEntry, MailOpenPile } from './mailEntryTypes';

type Params = {
  readonly pile: MailBoardPile;
  readonly openPile: MailOpenPile | null;
};

const SHOWN = 3;

export const mailPileShownOf = ({ pile, openPile }: Params): ReadonlyArray<MailEntry> => {
  if (openPile === null || openPile.name !== pile.name) {
    return [];
  }
  return openPile.isWhole ? pile.entries : pile.entries.slice(0, SHOWN);
};
