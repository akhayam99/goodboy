import type { MailBoard, MailEntry, MailGroupKey } from './mailEntryTypes';

type Params = { readonly board: MailBoard };

export type MailGroup = {
  readonly key: MailGroupKey;
  readonly label: string;
  readonly entries: ReadonlyArray<MailEntry>;
};

export const mailGroupsOf = ({ board }: Params): ReadonlyArray<MailGroup> => [
  { key: 'you', label: 'For you', entries: board.you },
  { key: 'know', label: 'Good to know', entries: board.know },
  { key: 'warnings', label: 'Not what it says', entries: board.warnings },
  ...board.piles.map((pile) => ({ key: pile.name, label: pile.label, entries: pile.entries })),
];
