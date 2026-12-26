import type { Agent, ProviderId, Session } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useTranscriptTrim } from '../../../hooks/useTranscriptTrim';
import { AuthRequiredCallout } from '../../AuthRequiredCallout';
import { ChatEmptyState } from '../ChatEmptyState';
import { TranscriptSkeleton } from './TranscriptSkeleton';
import { TrimmedTranscriptNotice } from './TrimmedTranscriptNotice';

type Props = {
  readonly session: Session;
  readonly agent: Agent | null;
  readonly phaseRuns: ReadonlyArray<Agent>;
  readonly disconnectedProvider: ProviderId | null;
};

export const EmptyTranscript = ({ session, agent, phaseRuns, disconnectedProvider }: Props) => {
  const trim = useTranscriptTrim({ agent });
  const refreshProviders = useAppStore((state) => state.refreshProviders);
  const identity = useAppStore((state) =>
    disconnectedProvider === null
      ? null
      : (state.authResults?.[disconnectedProvider]?.identity ?? null),
  );
  if (trim === 'reading') {
    return <TranscriptSkeleton />;
  }
  if (trim === 'trimmed') {
    return <TrimmedTranscriptNotice title="This transcript is no longer stored" />;
  }
  return (
    <div className="flex h-full items-center justify-center">
      {disconnectedProvider === null ? (
        <ChatEmptyState
          sessionId={session.id}
          selectedAgentId={agent?.id ?? null}
          phaseRuns={phaseRuns}
          hasWorkflow={session.workflowRuns.length > 0}
        />
      ) : (
        <div>
          <AuthRequiredCallout
            providerId={disconnectedProvider}
            identity={identity}
            onRefresh={() => void refreshProviders()}
          />
        </div>
      )}
    </div>
  );
};
