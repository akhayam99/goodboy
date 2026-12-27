import type { SessionDecision } from '@goodboy/types';

type Params = {
  readonly decisions: ReadonlyArray<SessionDecision>;
  readonly pendingRemovals: ReadonlySet<number>;
};

export const decisionRowsOf = ({ decisions, pendingRemovals }: Params) => ({
  closed: decisions
    .filter((row) => row.status !== 'active' && !pendingRemovals.has(row.number))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
  activeRows: decisions
    .filter((row) => row.status === 'active' || pendingRemovals.has(row.number))
    .sort((left, right) => right.number - left.number),
});
