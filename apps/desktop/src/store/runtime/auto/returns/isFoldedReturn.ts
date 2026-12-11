import type { AutoAttempt, AutoDelegation, AutoOutboxRow } from '@goodboy/db';
import { delegationContinueOf } from '../../../../features/auto/delegationContinueOf';
import { blockerKeyOf } from './blockerKeyOf';
import { lineageOf } from './lineageOf';
import { returnOfRow } from './returnOfRow';

type Params = {
  readonly delegation: AutoDelegation;
  readonly latest: AutoAttempt | null;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
  readonly envelope: unknown;
};

const endReasonOf = ({
  delegation,
  latest,
}: Pick<Params, 'delegation' | 'latest'>): string | null => latest?.endReason ?? delegation.reason;

export const isFoldedReturn = ({
  delegation,
  latest,
  delegations,
  rows,
  envelope,
}: Params): boolean => {
  if (delegation.retryOf === null || delegationContinueOf({ delegation })?.from !== 'user') {
    return false;
  }
  const lineage = lineageOf({ delegation, delegations, shouldFollowReplaces: false });
  const ids = new Set<string>(lineage.map((row) => row.id));
  const heard = rows
    .filter((row) => {
      const returnOf = returnOfRow({ row });
      return row.state !== 'dropped' && returnOf !== null && ids.has(returnOf);
    })
    .sort((left, right) => right.createdAt - left.createdAt)[0];
  const previousId = heard === undefined ? null : returnOfRow({ row: heard });
  const previous = delegations.find((row) => String(row.id) === previousId);
  return (
    previous !== undefined &&
    previous.outcome === 'blocked' &&
    previous.reason === endReasonOf({ delegation, latest }) &&
    blockerKeyOf({ envelope: previous.result }) === blockerKeyOf({ envelope })
  );
};
