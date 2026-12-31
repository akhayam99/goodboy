import { READ_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { useEffect, useRef } from 'react';
import type { AgentStatus, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { classifyAgent } from '../../session/agent-kind';
import { isAutoTreeActive } from '../autoTreePhases';
import { useAutoTreeViews } from '../useAutoTreeViews';
import { useOfferedBrowserStart } from '../hooks/useOfferedBrowserStart';
import { startSharedPoll } from './sharedPoll';

const LIVE_STATUSES: ReadonlySet<AgentStatus> = new Set<AgentStatus>([
  'pending',
  'running',
  'blocked',
]);

type Params = {
  readonly sessionId: SessionId;
};

export const useAutoTrees = ({ sessionId }: Params): ReadonlyArray<AutoTreeView> => {
  const views = useAutoTreeViews({ sessionId });
  useOfferedBrowserStart({ sessionId, views });
  const loadAutoTrees = useAppStore((state) => state.loadAutoTrees);
  const reportError = useAppStore((state) => state.reportError);
  const hasLiveAutoAgent = useAppStore((state) =>
    (state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY).some(
      (agent) =>
        LIVE_STATUSES.has(agent.status) &&
        classifyAgent({ agent, override: state.agentKindOverride[agent.id] ?? null }) === 'auto',
    ),
  );
  const hasReported = useRef(false);
  const isPolling =
    hasLiveAutoAgent || views.some((view) => isAutoTreeActive({ phase: view.tree.phase }));

  useEffect(() => {
    const load = () => {
      loadAutoTrees({ sessionId })
        .then(() => {
          hasReported.current = false;
        })
        .catch((error: unknown) => {
          if (hasReported.current) {
            return;
          }
          hasReported.current = true;
          void reportError({
            recovery: READ_FAILED,
            title: "Couldn't read the runs",
            error,
            sessionId,
          });
        });
    };
    load();
    if (!isPolling) {
      return;
    }
    return startSharedPoll({ sessionId, load });
  }, [isPolling, loadAutoTrees, reportError, sessionId]);

  return views;
};
