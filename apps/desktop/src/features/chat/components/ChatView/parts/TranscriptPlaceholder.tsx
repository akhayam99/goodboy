import type { Ref } from 'react';
import type { Agent, AgentId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { AuthRequiredCallout } from '../../AuthRequiredCallout';
import { ChatEmptyState } from '../ChatEmptyState';
import { ChatTailSlot } from './ChatTailSlot';

type Props = {
  readonly session: Session;
  readonly agentId: AgentId | null;
  readonly phaseRuns: ReadonlyArray<Agent>;
  readonly isSignedOut: boolean;
  readonly slotRef: Ref<HTMLLIElement>;
};

export const TranscriptPlaceholder = ({
  session,
  agentId,
  phaseRuns,
  isSignedOut,
  slotRef,
}: Props) => {
  const provider = session.providerPreference.defaultProvider;
  const identity = useAppStore((state) => state.authResults?.[provider]?.identity ?? null);
  const refreshProviders = useAppStore((state) => state.refreshProviders);
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-default">
      {isSignedOut ? (
        <AuthRequiredCallout
          providerId={provider}
          identity={identity}
          onRefresh={() => void refreshProviders()}
        />
      ) : (
        <ChatEmptyState
          sessionId={session.id}
          selectedAgentId={agentId}
          phaseRuns={phaseRuns}
          hasWorkflow={session.workflowRuns.length > 0}
        />
      )}
      <ul className="w-full">
        <ChatTailSlot slotRef={slotRef} />
      </ul>
    </div>
  );
};
