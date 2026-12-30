import type { MailBoard, MailEntry, MailOpenPile } from './mailEntryTypes';
import { mailPileShownOf } from './mailPileShownOf';
import type { MailZone } from './mailViewTypes';

type Params = {
  readonly board: MailBoard | null;
  readonly folded: ReadonlyArray<MailZone>;
  readonly openPile: MailOpenPile | null;
};

const NOTHING: ReadonlyArray<MailEntry> = [];

export const mailHomeEntriesOf = ({ board, folded, openPile }: Params): ReadonlyArray<MailEntry> =>
  board === null
    ? NOTHING
    : [
        ...board.you,
        ...(folded.includes('know') ? NOTHING : board.know),
        ...(folded.includes('away')
          ? NOTHING
          : board.piles.flatMap((pile) => mailPileShownOf({ pile, openPile }))),
      ];
