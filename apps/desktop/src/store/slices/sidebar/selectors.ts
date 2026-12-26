import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { attentionByWorkspaceOf } from './attentionByWorkspaceOf';
import { attentionElsewhereOf, type AttentionElsewhere } from './attentionElsewhereOf';
import type { WorkspaceAttentionEntry, WorkspaceAttentionMap } from './state';

export const useWorkspaceHasUnread = (workspaceId: WorkspaceId | null): boolean =>
  useAppStore((s) => (workspaceId ? s.unreadWorkspaceIds.has(workspaceId) : false));

export const useHasUnreadElsewhere = (currentId: WorkspaceId | null): boolean =>
  useAppStore((s) => {
    const shown = new Set<WorkspaceId>(Object.values(s.windowPresence).filter((ws) => ws != null));
    for (const id of s.unreadWorkspaceIds) {
      if (id !== currentId && !shown.has(id)) {
        return true;
      }
    }
    return false;
  });

type ByWorkspaceParams = {
  readonly currentId: WorkspaceId | null;
};

const useAttentionByWorkspace = ({ currentId }: ByWorkspaceParams): WorkspaceAttentionMap => {
  const fromDatabase = useAppStore((s) => s.attentionFromDatabase);
  const fromWindows = useAppStore((s) => s.attentionFromWindows);
  const shownKey = useAppStore((s) =>
    Object.values(s.windowPresence)
      .flatMap((id) => (id === null ? [] : [id]))
      .sort()
      .join('\n'),
  );
  return useMemo(() => {
    const shownIds = new Set<string>(shownKey === '' ? [] : shownKey.split('\n'));
    if (currentId !== null) {
      shownIds.add(currentId);
    }
    return attentionByWorkspaceOf({ fromDatabase, fromWindows, shownIds });
  }, [fromDatabase, fromWindows, shownKey, currentId]);
};

type AttentionOfParams = {
  readonly workspaceId: WorkspaceId;
};

export const useWorkspaceAttentionEntry = ({
  workspaceId,
}: AttentionOfParams): WorkspaceAttentionEntry | null => {
  const byWorkspace = useAttentionByWorkspace({ currentId: null });
  return byWorkspace[workspaceId] ?? null;
};

type ElsewhereParams = {
  readonly currentId: WorkspaceId | null;
};

export const useAttentionElsewhere = ({ currentId }: ElsewhereParams): AttentionElsewhere => {
  const byWorkspace = useAttentionByWorkspace({ currentId });
  const connectedKey = useAppStore((s) => s.workspaces.map(({ id }) => id).join('\n'));
  return useMemo(
    () =>
      attentionElsewhereOf({
        byWorkspace,
        currentId,
        connectedIds: new Set(connectedKey.split('\n')),
      }),
    [byWorkspace, connectedKey, currentId],
  );
};
