import { useMemo } from 'react';
import { useAppStore, useSessions, useWorkspaceAttention } from '../../../../store';
import { useChatActivity } from '../../../../features/workspace-chat/hooks/useChatActivity';
import { useNow } from '../../../../shared/hooks/useNow';
import { useToolChecks } from '../../../../features/connections/hooks/useToolChecks';
import { connectionsAttentionOf } from '../../../../features/connections/model/connectionsAttentionOf';
import type { ColumnDoorId } from '../../../../shared/navigation/columnPlace';
import { useRepoEntries } from '../../../../features/workspace/hooks/useRepoEntries';
import { repoEntryFactsOf } from '../../../../features/workspace/components/RepoStatus/repoEntryFactsOf';
import { doorSignalOf, type DoorSignal } from '../doorSignal';

type Params = Record<never, never>;

const PROVIDER_CLOCK_MS = 60_000;

export const useDoorSignals = ({}: Params): Partial<Record<ColumnDoorId, DoorSignal>> => {
  const { runningCount, hasUnread } = useChatActivity();
  const taskNewCount = useAppStore((state) =>
    state.currentWorkspaceId === null
      ? 0
      : (state.taskNewKeys[state.currentWorkspaceId]?.length ?? 0),
  );
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId);
  const sessions = useSessions();
  const attention = useWorkspaceAttention({ workspaceId: currentWorkspaceId, sessions });
  const nowMs = useNow(PROVIDER_CLOCK_MS);
  useToolChecks({ workspaceId: currentWorkspaceId });
  const behind = repoEntryFactsOf({
    entries: useRepoEntries({ workspaceId: currentWorkspaceId }),
  });
  const connectionsAttention = useAppStore((state) => connectionsAttentionOf({ state, nowMs }));

  return useMemo(
    () => ({
      board: doorSignalOf({
        kind: 'board',
        count: attention.count,
        tone: attention.tone,
        reasons: attention.reasons,
        quietCount: attention.quietCount,
        quietReasons: attention.quietReasons,
      }),
      inbox: doorSignalOf({ kind: 'inbox', count: taskNewCount }),
      chat: doorSignalOf({ kind: 'chat', count: runningCount, hasUnread }),
      workspacePage: doorSignalOf({
        kind: 'workspacePage',
        count: behind.behindCount,
        reasons: [behind.sentence],
      }),
      connections: doorSignalOf({
        kind: 'connections',
        reasons: connectionsAttention === null ? [] : [connectionsAttention],
      }),
    }),
    [
      attention,
      taskNewCount,
      runningCount,
      hasUnread,
      connectionsAttention,
      behind.behindCount,
      behind.sentence,
    ],
  );
};
