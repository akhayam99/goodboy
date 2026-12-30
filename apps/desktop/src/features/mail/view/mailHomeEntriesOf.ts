import type { MailBoard, MailEntry, MailOpenPile } from './mailEntryTypes';
import { mailPileShownOf } from './mailPileShownOf';
import type { MailZone } from './mailViewTypes';

type Params = {
  readonly board: MailBoard | null;
  readonly folded: ReadonlyArray<MailZone>;
  readonly openPiles: ReadonlyArray<MailOpenPile>;
};

const NOTHING: ReadonlyArray<MailEntry> = [];

export const mailHomeEntriesOf = ({
  board,
  folded,
  openPiles,
}: Params): ReadonlyArray<MailEntry> =>
  board === null
    ? NOTHING
    : [
        ...board.you,
        ...(folded.includes('know') ? NOTHING : board.know),
        ...(folded.includes('away')
          ? NOTHING
          : board.piles.flatMap((pile) => mailPileShownOf({ pile, openPiles }))),
      ];
