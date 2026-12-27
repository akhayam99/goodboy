import type { SessionAttentionReason } from '@goodboy/types';
import type { OverviewMoves } from '../../central/next/overviewMovesOf';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';
import { movesOfReason } from './movesOfReason';

type Params = {
  readonly needsYou: ReadonlyArray<NeedsYouItem>;
  readonly moves: OverviewMoves;
  readonly reason: SessionAttentionReason;
};

export const needsOfReason = ({ needsYou, moves, reason }: Params): ReadonlyArray<NeedsYouItem> => {
  const fitting = movesOfReason({
    cards: [...moves.needsYou, ...moves.next, ...moves.rest],
    reason,
  }).map((card): NeedsYouItem => ({ kind: 'move', id: card.id, card }));
  const fittingIds = new Set(fitting.map((item) => item.id));
  return [...fitting, ...needsYou.filter((item) => !fittingIds.has(item.id))];
};
