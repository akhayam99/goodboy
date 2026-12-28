import type { MailBoard } from './mailEntryTypes';

type Params = { readonly board: MailBoard };

export const hasMailOnBoard = ({ board }: Params): boolean =>
  board.you.length > 0 ||
  board.warnings.length > 0 ||
  board.know.length > 0 ||
  board.piles.length > 0 ||
  board.hiddenPiles.some((pile) => pile.entries.length > 0);
