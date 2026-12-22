import type { Session } from '@goodboy/types';
import { SkeletonSwap } from '@goodboy/ui';
import { SessionOverviewPane } from '../../SessionOverviewPane';
import { useSessionEntryReads } from '../../../hooks/useSessionEntryReads';
import { SessionOverviewLoading } from './SessionOverviewLoading';

type Props = {
  readonly session: Session;
};

export const OverviewEntryGate = ({ session }: Props) => {
  const { entryRead, retry } = useSessionEntryReads({ sessionId: session.id });
  return (
    <SkeletonSwap
      gateKey={session.id}
      isLoaded={entryRead === 'read'}
      className="h-full w-full"
      skeleton={
        <SessionOverviewLoading
          isFreshLayout={session.workflowRuns.every((run) => run.discardedAt != null)}
          onRetry={retry}
        />
      }
    >
      <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
        <SessionOverviewPane session={session} />
      </div>
    </SkeletonSwap>
  );
};
