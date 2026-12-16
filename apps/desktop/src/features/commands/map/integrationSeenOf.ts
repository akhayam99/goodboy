import { brandId, type WorkspaceId } from '@goodboy/types';
import type { ResolvedArgs } from '../resolvedArgs';
import { seenTextOf } from './seenTextOf';

type ReadParams = {
  readonly seen: ResolvedArgs | undefined;
};

type StateParams = {
  readonly currentWorkspaceId: WorkspaceId | null;
};

export const integrationSeenOf = ({ currentWorkspaceId }: StateParams): ResolvedArgs =>
  currentWorkspaceId === null ? {} : { workspaceId: currentWorkspaceId };

export const seenWorkspaceOf = ({ seen }: ReadParams): WorkspaceId | null => {
  const text = seenTextOf({ seen, name: 'workspaceId' });
  return text === null ? null : brandId<WorkspaceId>({ value: text });
};
