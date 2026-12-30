import type { MailBoardPile, MailEntry, MailOpenPile } from './mailEntryTypes';

type Params = {
  readonly pile: MailBoardPile;
  readonly openPiles: ReadonlyArray<MailOpenPile>;
};

const SHOWN = 3;

export const mailPileShownOf = ({ pile, openPiles }: Params): ReadonlyArray<MailEntry> => {
  const open = openPiles.find(({ name }) => name === pile.name);
  if (open === undefined) {
    return [];
  }
  return open.isWhole ? pile.entries : pile.entries.slice(0, SHOWN);
};
