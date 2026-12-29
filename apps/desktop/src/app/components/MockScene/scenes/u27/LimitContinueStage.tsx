import { useEffect } from 'react';
import { brandId, type AgentId, type ProviderRunId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { TranscriptErrorRow } from '../../../../../features/chat/components/TranscriptCards/TranscriptErrorRow';
import type { LimitStop } from '../../../../../store/slices/limitStops/state';
import { sceneClock } from '../../sceneClock';

const ANCHOR = '2026-09-07T13:15:00.000Z';
const RESET_AT = '2026-09-07T18:40:00.000Z';

const RUN_ID = brandId<ProviderRunId>({ value: 'mock-run-harborline-export' });
const AGENT_ID = brandId<AgentId>({ value: 'mock-agent-harborline-export' });
const SESSION_ID = brandId<SessionId>({ value: 'mock-session-harborline-export' });

const MESSAGE = "You've hit your usage limit. Try again at 18:40.";

const stopAt = ({ isScheduled }: Pick<LimitStop, 'isScheduled'>): LimitStop => ({
  runId: RUN_ID,
  agentId: AGENT_ID,
  sessionId: SESSION_ID,
  provider: 'anthropic',
  resetAtMs: sceneClock({ anchor: ANCHOR }).ms({ at: RESET_AT }),
  isScheduled,
  input: {
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    content: 'finish the Harborline export',
  },
});

const show = ({ isScheduled }: Pick<LimitStop, 'isScheduled'>): void =>
  useAppStore.setState({ limitStops: { [RUN_ID]: stopAt({ isScheduled }) } });

export const LimitContinueStage = () => {
  useEffect(() => {
    const { continueAfterLimit, cancelLimitContinue } = useAppStore.getState();
    useAppStore.setState({
      continueAfterLimit: async () => show({ isScheduled: true }),
      cancelLimitContinue: async () => show({ isScheduled: false }),
    });
    show({ isScheduled: false });
    return () => useAppStore.setState({ limitStops: {}, continueAfterLimit, cancelLimitContinue });
  }, []);

  return (
    <main className="flex h-screen items-center justify-center bg-background text-foreground">
      <div className="flex w-full max-w-prose flex-col gap-3 p-6">
        <TranscriptErrorRow message={MESSAGE} runId={RUN_ID} onRetry={() => undefined} />
      </div>
    </main>
  );
};
