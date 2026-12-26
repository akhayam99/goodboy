import type { Ref } from 'react';
import type { AgentId, Session } from '@goodboy/types';
import { ErrorStrip } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useProviderHealth } from '../../../../../shared/hooks/useProviderHealth';
import { useTranscriptTrim } from '../../../hooks/useTranscriptTrim';
import { AuthRequiredCallout } from '../../AuthRequiredCallout';
import { ChatEmptyState } from '../ChatEmptyState';
import { ChatTailSlot } from './ChatTailSlot';
import { TranscriptSkeleton } from './TranscriptSkeleton';
import { TrimmedTranscriptNotice } from './TrimmedTranscriptNotice';

type Props = {
  readonly session: Session;
  readonly agentId: AgentId | null;
  readonly slotRef: Ref<HTMLLIElement>;
};

export const TranscriptPlaceholder = ({ session, agentId, slotRef }: Props) => {
  const provider = session.providerPreference.defaultProvider;
  const phaseRuns = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const trim = useTranscriptTrim({ agent: phaseRuns.find((run) => run.id === agentId) ?? null });
  const isSignedOut = useProviderHealth({ providerId: provider }).standing === 'signed_out';
  const identity = useAppStore((state) => state.authResults?.[provider]?.identity ?? null);
  const refreshProviders = useAppStore((state) => state.refreshProviders);
  if (trim.kind === 'reading') {
    return <TranscriptSkeleton />;
  }
  if (trim.kind === 'failed') {
    return (
      <div className="flex w-full flex-col gap-default">
        <ErrorStrip labels={['this transcript']} error={trim.error} onRetry={trim.retry} />
        <ul className="w-full">
          <ChatTailSlot slotRef={slotRef} />
        </ul>
      </div>
    );
  }
  if (trim.kind === 'trimmed') {
    return (
      <ul className="flex w-full flex-col gap-default">
        <li>
          <TrimmedTranscriptNotice title="This transcript is no longer stored" />
        </li>
        <ChatTailSlot slotRef={slotRef} />
      </ul>
    );
  }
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
