import type { MailHide } from '@goodboy/types';
import { mailEntryOf } from './mailEntryOf';
import { mailPileEntriesOf } from './mailPileEntriesOf';
import type { MailBoard, MailBoardPile, MailEntry } from './mailEntryTypes';
import { mailPileNoteOf } from './mailPileNoteOf';
import type { MailPile, MailPileName, MailView } from './mailViewTypes';

type Params = {
  readonly view: MailView;
  readonly hides: ReadonlyArray<MailHide>;
  readonly search: string;
  readonly now: number;
};

type PileParams = { readonly pile: MailPile };

type MatchParams = { readonly entry: MailEntry };

const LABELS = {
  news: 'Newsletters',
  receipts: 'Receipts',
  waiting: 'Waiting for others',
  notices: 'Notices',
  other: 'Everything else',
} as const satisfies Record<MailPileName, string>;

export const mailBoardOf = ({ view, hides, search, now }: Params): MailBoard => {
  const { senders } = view;
  const words = search.trim().toLowerCase();
  const isFound = ({ entry }: MatchParams): boolean =>
    words === '' ||
    `${entry.title}\n${entry.row.sender.name}\n${entry.row.sender.address}\n${entry.subject}`
      .toLowerCase()
      .includes(words);
  const pileOf = ({ pile }: PileParams): MailBoardPile => {
    const rows =
      pile.name === 'waiting'
        ? pile.rows
        : pile.rows.filter((row) => row.mails.some((mail) => mail.box === 'inbox'));
    const entries = rows
      .flatMap((row) => mailPileEntriesOf({ row, senders, now }))
      .filter((entry) => isFound({ entry }));
    const faces = pile.senders.flatMap(
      (sender) =>
        entries.find(
          (entry) => entry.row.sender.address.toLowerCase() === sender.address.toLowerCase(),
        )?.face ?? [],
    );
    return {
      name: pile.name,
      label: LABELS[pile.name],
      note: mailPileNoteOf({ pile: { ...pile, rows } }),
      count: words === '' ? rows.reduce((sum, row) => sum + row.mails.length, 0) : entries.length,
      faces,
      entries,
    };
  };
  const piles = view.away.map((pile) => pileOf({ pile })).filter((pile) => pile.entries.length > 0);
  return {
    you: view.you
      .map((row) => mailEntryOf({ row, senders, now }))
      .filter((entry) => isFound({ entry })),
    know: view.know
      .map(({ row }) => mailEntryOf({ row, senders, now }))
      .filter((entry) => isFound({ entry })),
    warnings: view.warnings
      .map(({ row, imitation }) => mailEntryOf({ row, imitation, now }))
      .filter((entry) => isFound({ entry })),
    piles,
    awayCount: piles.reduce((sum, pile) => sum + pile.count, 0),
    hiddenPiles: view.hidden.piles.map((pile) => pileOf({ pile })),
    hiddenSenders: hides.filter((hide) => hide.kind === 'sender').map((hide) => hide.value),
  };
};
