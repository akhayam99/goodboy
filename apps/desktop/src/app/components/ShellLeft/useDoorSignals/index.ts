import { useMemo } from 'react';
import { useAppStore } from '../../../../store';
import { useChatActivity } from '../../../../features/workspace-chat/hooks/useChatActivity';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { useNow } from '../../../../shared/hooks/useNow';
import { useToolChecks } from '../../../../features/connections/hooks/useToolChecks';
import { connectionsAttentionOf } from '../../../../features/connections/model/connectionsAttentionOf';
import type { ColumnDoorId } from '../../../../shared/navigation/columnPlace';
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
  const mailWaiting = useAppStore((state) => {
    const workspaceId = state.currentWorkspaceId;
    const isShown = state.mailWorkspaceAccounts.some((row) => row.workspaceId === workspaceId);
    return workspaceId === null || !isShown ? 0 : (state.mailWaiting[workspaceId] ?? 0);
  });
  const { attention } = useNowSessions({});
  const nowMs = useNow(PROVIDER_CLOCK_MS);
  const currentWorkspaceId = useAppStore((state) => state.currentWorkspaceId);
  useToolChecks({ workspaceId: currentWorkspaceId });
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
      mail: doorSignalOf({ kind: 'mail', count: mailWaiting }),
      chat: doorSignalOf({ kind: 'chat', count: runningCount, hasUnread }),
      connections: doorSignalOf({
        kind: 'connections',
        reasons: connectionsAttention === null ? [] : [connectionsAttention],
      }),
    }),
    [attention, taskNewCount, mailWaiting, runningCount, hasUnread, connectionsAttention],
  );
};
