import { PROVIDER_CAPABILITIES } from '@goodboy/core/providers';
import type { ProviderId, SessionId } from '@goodboy/types';
import { invokeAgentList } from '../../../features/workflows/workflows';
import { formatError } from '@goodboy/ui';
import { withAgentsError } from '../sessions/withAgentsError';
import { sessionReads } from '../../runtime/state-writes/sessionReads';
import type { SetFn } from './types';

const PROVIDER_IDS: ReadonlyArray<ProviderId> = Object.keys(PROVIDER_CAPABILITIES).filter(
  (id): id is ProviderId => id in PROVIDER_CAPABILITIES,
);

export const loadPhaseRunsForSession = (set: SetFn) => {
  return async (sessionId: SessionId) => {
    const claim = sessionReads.picks({ sessionId });
    const runs = await invokeAgentList(sessionId).catch((error: unknown) => {
      if (claim.isCurrent()) {
        set((state) =>
          state.sessionPhaseRuns[sessionId] === undefined
            ? {
                sessionAgentsError: withAgentsError({
                  errors: state.sessionAgentsError,
                  sessionId,
                  error: formatError(error),
                }),
              }
            : {},
        );
      }
      throw error;
    });
    if (!claim.isCurrent()) {
      return;
    }
    set((state) => {
      const modelOverrides = { ...state.agentModelOverride };
      const providerOverrides = { ...state.agentProviderOverride };
      const effortOverrides = { ...state.agentEffortOverride };
      for (const run of runs) {
        if (run.modelOverride != null && modelOverrides[run.id] == null) {
          modelOverrides[run.id] = run.modelOverride;
        }
        const provider = PROVIDER_IDS.find((id) => id === run.providerOverride);
        if (provider != null && providerOverrides[run.id] == null) {
          providerOverrides[run.id] = provider;
        }
        if (run.effort != null && effortOverrides[run.id] == null) {
          effortOverrides[run.id] = run.effort;
        }
      }
      return {
        sessionPhaseRuns: { ...state.sessionPhaseRuns, [sessionId]: runs },
        sessionAgentsError: withAgentsError({
          errors: state.sessionAgentsError,
          sessionId,
          error: null,
        }),
        agentModelOverride: modelOverrides,
        agentProviderOverride: providerOverrides,
        agentEffortOverride: effortOverrides,
      };
    });
  };
};
