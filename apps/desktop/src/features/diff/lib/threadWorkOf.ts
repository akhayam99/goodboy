import type { ResolveQueueRow } from '../../resolve/buildResolveQueueRows';
import type { ReviewCommentState } from '../../resolve/reviewCommentState';
import type { ThreadWork } from '../components/DiffView/types';

type Params = {
  readonly row: ResolveQueueRow;
  readonly state: ReviewCommentState | null;
};

export const threadWorkOf = ({ row, state }: Params): ThreadWork | null =>
  state === 'drafting'
    ? { agentId: row.attempt?.agentId ?? null, isQueued: row.attempt?.phase === 'queued' }
    : null;
