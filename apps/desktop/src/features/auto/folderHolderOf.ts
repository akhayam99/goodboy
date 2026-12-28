import type { AutoDelegation } from '@goodboy/db';
import { folderPathOf } from './folderPathOf';

type Params = {
  readonly delegation: AutoDelegation;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

export const folderHolderOf = ({ delegation, delegations }: Params): AutoDelegation | null => {
  const path = delegation.state === 'accepted' ? folderPathOf({ delegation }) : null;
  if (path === null) {
    return null;
  }
  return delegations
    .filter(
      (other) =>
        other.id !== delegation.id &&
        (other.state === 'starting' || other.state === 'running') &&
        folderPathOf({ delegation: other }) === path,
    )
    .reduce<AutoDelegation | null>(
      (latest, other) => (latest === null || other.deadlineAt > latest.deadlineAt ? other : latest),
      null,
    );
};
