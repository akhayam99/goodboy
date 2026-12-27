import type { WorkspaceId } from '@goodboy/types';
import type { WorkspaceAttentionMap } from './state';

type Params = {
  readonly byWorkspace: WorkspaceAttentionMap;
  readonly currentId: WorkspaceId | null;
  readonly connectedIds: ReadonlySet<string>;
};

export type AttentionElsewhere = {
  readonly count: number;
  readonly tone: 'danger' | 'warning' | null;
};

export const attentionElsewhereOf = ({
  byWorkspace,
  currentId,
  connectedIds,
}: Params): AttentionElsewhere => {
  const others = Object.entries(byWorkspace)
    .filter(([id]) => id !== currentId && connectedIds.has(id))
    .map(([, entry]) => entry);
  const hasDanger = others.some((entry) => entry.tone === 'danger');
  const tone = hasDanger ? 'danger' : 'warning';
  return {
    count: others.reduce((sum, entry) => sum + entry.count, 0),
    tone: others.length === 0 ? null : tone,
  };
};
