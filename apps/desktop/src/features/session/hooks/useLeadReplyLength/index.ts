import { useCallback, useEffect, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { Agent, Session, VerbosityLevel } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { resolveSessionSettings } from '../../../../store/slices/overrides/selectResolvedSettings';
import { createLatestOnly } from '../../../../store/runtime/state-writes/latestOnly';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
};

type PickParams = {
  readonly level: VerbosityLevel;
};

export type LeadReplyLength = Readonly<{
  level: VerbosityLevel;
  error: string | null;
  isPending: boolean;
  pick: (params: PickParams) => Promise<void>;
}>;

const PICK_KEY = 'lead-reply-length';

export const useLeadReplyLength = ({ session, agent }: Params): LeadReplyLength => {
  const sessionId = session.id;
  const agentId = agent.id;
  const setAgentVerbosity = useAppStore((state) => state.setAgentVerbosity);
  const workspaceLevel = useAppStore(
    (state) => resolveSessionSettings({ state, session }).defaultVerbosityOverride ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const latestRef = useRef(createLatestOnly());

  useEffect(() => {
    const latest = latestRef.current;
    setError(null);
    setIsPending(false);
    return () => latest.cancel({ key: PICK_KEY });
  }, [sessionId, agentId]);

  const pick = useCallback(
    async ({ level }: PickParams): Promise<void> => {
      setError(null);
      setIsPending(true);
      try {
        const outcome = await latestRef.current.run({
          key: PICK_KEY,
          request: () => setAgentVerbosity(sessionId, agentId, level),
          apply: () => undefined,
        });
        if (outcome === 'applied') {
          setIsPending(false);
        }
      } catch (failure) {
        setIsPending(false);
        setError(`Couldn't change it. ${formatError(failure)}`);
      }
    },
    [agentId, sessionId, setAgentVerbosity],
  );

  return { level: agent.verbosity ?? workspaceLevel ?? 'normal', error, isPending, pick };
};
