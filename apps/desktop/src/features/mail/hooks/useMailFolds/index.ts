import { useState } from 'react';
import type { MailBoard, MailOpenPile } from '../../view/mailEntryTypes';
import type { MailPileName, MailZone } from '../../view/mailViewTypes';
import type { MailActions } from '../useMailActions';

type Params = {
  readonly board: MailBoard | null;
  readonly zones: ReadonlyArray<MailZone>;
  readonly search: string;
  readonly actions: Pick<MailActions, 'show' | 'hide'>;
};

type SearchFolds = {
  readonly search: string;
  readonly zones: ReadonlyArray<MailZone>;
  readonly closed: ReadonlyArray<MailPileName>;
  readonly whole: ReadonlyArray<MailPileName>;
};

type ZoneParams = { readonly zone: MailZone };

type PileParams = { readonly name: MailPileName };

export type MailFolds = {
  readonly folded: ReadonlyArray<MailZone>;
  readonly openPiles: ReadonlyArray<MailOpenPile>;
  readonly toggleZone: (params: ZoneParams) => void;
  readonly togglePile: (params: PileParams) => void;
  readonly showPile: (params: PileParams) => void;
};

export const useMailFolds = ({ board, zones, search, actions }: Params): MailFolds => {
  const words = search.trim();
  const [openPile, setOpenPile] = useState<MailOpenPile | null>(null);
  const [last, setLast] = useState<SearchFolds | null>(null);

  if (words === '') {
    return {
      folded: zones,
      openPiles: openPile === null ? [] : [openPile],
      toggleZone: ({ zone }: ZoneParams) => {
        const change = zones.includes(zone) ? actions.show : actions.hide;
        void change({ kind: 'zone', value: zone });
      },
      togglePile: ({ name }: PileParams) =>
        setOpenPile(openPile?.name === name ? null : { name, isWhole: false }),
      showPile: ({ name }: PileParams) => setOpenPile({ name, isWhole: true }),
    };
  }

  const folds = last?.search === words ? last : { search: words, zones: [], closed: [], whole: [] };
  return {
    folded: folds.zones,
    openPiles: (board?.piles ?? [])
      .filter(({ name }) => !folds.closed.includes(name))
      .map(({ name }) => ({ name, isWhole: folds.whole.includes(name) })),
    toggleZone: ({ zone }: ZoneParams) => {
      const others = folds.zones.filter((other) => other !== zone);
      setLast({ ...folds, zones: folds.zones.includes(zone) ? others : [...others, zone] });
    },
    togglePile: ({ name }: PileParams) => {
      const others = folds.closed.filter((other) => other !== name);
      setLast({ ...folds, closed: folds.closed.includes(name) ? others : [...others, name] });
    },
    showPile: ({ name }: PileParams) => setLast({ ...folds, whole: [...folds.whole, name] }),
  };
};
