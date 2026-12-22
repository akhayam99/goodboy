import type { AutoDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { delegationMountIdOf } from '../auto/delegationMountIdOf';
import { NO_TOUCHED_MOUNT_IDS, type TouchedMountIds } from './touchedMountIdsOf';

type MemberMount = Readonly<{
  id: AgentId;
  mountId: string | null;
}>;

type Params = {
  readonly root: MemberMount;
  readonly members: ReadonlyArray<MemberMount>;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly touchedMountIds?: TouchedMountIds;
};

export const runMountIdsOf = ({
  root,
  members,
  delegations,
  touchedMountIds = NO_TOUCHED_MOUNT_IDS,
}: Params): ReadonlyArray<string> => {
  const candidates: Array<string | null> = [];
  for (const member of [root, ...members]) {
    candidates.push(member.mountId, ...(touchedMountIds.get(member.id) ?? []));
  }
  for (const delegation of delegations) {
    candidates.push(delegationMountIdOf({ delegation }));
  }
  return [...new Set(candidates.filter((mountId): mountId is string => mountId !== null))];
};
