import type { SessionAttentionReason } from '@goodboy/types';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';
import { movesOfReason } from './movesOfReason';

type Params = {
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly stagedIds: ReadonlyArray<string>;
  readonly reason: SessionAttentionReason;
  readonly isRead: boolean;
};

const KIND_OF: Readonly<Partial<Record<SessionAttentionReason, NeedsYouItem['kind']>>> = {
  'open-question': 'question',
  'needs-approval': 'permission',
  'browser-ask': 'browser',
};

export const firstNeedOf = ({ items, stagedIds, reason, isRead }: Params): NeedsYouItem | null => {
  const open = items.filter(
    (item) => item.kind !== 'question' || !stagedIds.includes(item.question.id),
  );
  const [move] = movesOfReason({
    cards: open.flatMap((item) => (item.kind === 'move' ? [item.card] : [])),
    reason,
  });
  const fit =
    open.find((item) => item.kind === KIND_OF[reason]) ??
    (reason === 'open-question' ? open.find((item) => item.kind === 'unsent') : undefined) ??
    open.find((item) => item.kind === 'move' && item.card === move);
  return fit ?? (isRead ? (open[0] ?? null) : null);
};
