import { autoRefusalUserReason } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { AutoRefusal } from '../../../store/slices/auto-view/state';
import type { RunGraphNote } from './runGraphTypes';
import { spawnedByRunIdOf } from './spawnedByRunIdOf';

type Params = {
  readonly refusals: ReadonlyArray<AutoRefusal>;
  readonly roots: ReadonlyArray<AutoDelegation>;
};

export type RefusalFolds = Readonly<{
  foldedIds: ReadonlySet<string>;
  notesByDelegationId: ReadonlyMap<string, ReadonlyArray<RunGraphNote>>;
}>;

type FollowParams = {
  readonly refusal: AutoRefusal;
  readonly root: AutoDelegation;
};

const isFollowedBy = ({ refusal, root }: FollowParams): boolean => {
  if (root.createdAt < refusal.createdAt) {
    return false;
  }
  if (refusal.roles.length > 0 && !refusal.roles.includes(root.role)) {
    return false;
  }
  const spawnedBy = spawnedByRunIdOf({ delegation: root });
  return spawnedBy === null || spawnedBy === refusal.runId;
};

export const refusalFoldsOf = ({ refusals, roots }: Params): RefusalFolds => {
  const ordered = [...roots].sort((first, second) => first.createdAt - second.createdAt);
  const foldedIds = new Set<string>();
  const notes = new Map<string, Array<RunGraphNote>>();
  for (const refusal of refusals) {
    if (refusal.code !== 'spec_invalid') {
      continue;
    }
    const next = ordered.find((root) => isFollowedBy({ refusal, root }));
    if (next === undefined) {
      continue;
    }
    foldedIds.add(refusal.rowId);
    const list = notes.get(next.id) ?? [];
    list.push({
      kind: 'refused_before',
      code: refusal.code,
      reason: autoRefusalUserReason({ code: refusal.code }),
      atMs: refusal.createdAt,
    });
    notes.set(next.id, list);
  }
  return { foldedIds, notesByDelegationId: notes };
};
