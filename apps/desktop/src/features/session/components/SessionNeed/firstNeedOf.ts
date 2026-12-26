import type { SessionAttentionReason } from '@goodboy/types';
import type { NeedsYouItem } from '../SessionOverviewPane/needsYouItemsOf';

type Params = {
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly stagedIds: ReadonlyArray<string>;
  readonly reason: SessionAttentionReason;
};

const KIND_OF: Readonly<Partial<Record<SessionAttentionReason, NeedsYouItem['kind']>>> = {
  'open-question': 'question',
  'needs-approval': 'permission',
  'browser-ask': 'browser',
};

export const firstNeedOf = ({ items, stagedIds, reason }: Params): NeedsYouItem | null => {
  if (reason === 'pr-approved') {
    return null;
  }
  const open = items.filter(
    (item) => item.kind !== 'question' || !stagedIds.includes(item.question.id),
  );
  return open.find((item) => item.kind === (KIND_OF[reason] ?? 'move')) ?? open[0] ?? null;
};
