import { useEffect } from 'react';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { READ_FAILED } from '../../../../../../store/slices/notifications/errorRecovery';

type Params = {
  readonly session: Session;
};

export const useComposerDataLoad = ({ session }: Params) => {
  const loadScripts = useAppStore((s) => s.loadScripts);
  const loadPhaseTemplates = useAppStore((s) => s.loadPhaseTemplates);
  const loadPhaseRunsForSession = useAppStore((s) => s.loadPhaseRunsForSession);
  const loadAgentQueues = useAppStore((s) => s.loadAgentQueues);
  const drainSessionQueues = useAppStore((s) => s.drainSessionQueues);
  const reportError = useAppStore((s) => s.reportError);

  useEffect(() => {
    void loadScripts(session.workspaceId);
    void loadPhaseTemplates(session.workspaceId);
  }, [session.workspaceId, loadScripts, loadPhaseTemplates]);

  useEffect(() => {
    void loadPhaseRunsForSession(session.id)
      .then(() => loadAgentQueues(session.id))
      .then(() => drainSessionQueues({ sessionId: session.id }))
      .catch((error: unknown) =>
        reportError({
          recovery: READ_FAILED,
          title: "Couldn't read the queued messages",
          error,
          severity: 'warning',
          sessionId: session.id,
        }),
      );
  }, [session.id, loadPhaseRunsForSession, loadAgentQueues, drainSessionQueues, reportError]);
};
