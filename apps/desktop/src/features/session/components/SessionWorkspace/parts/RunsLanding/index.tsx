import { useState } from 'react';
import type { Session } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { useIsSessionCollectionLoaded } from '../../../../../../store';
import { PlaceSkeleton } from '../../../../../../shared/components/PlaceSkeleton';
import { useIsStartRunOpen } from '../../../../hooks/useIsStartRunOpen';
import { useSessionRuns } from '../../../../hooks/useSessionRuns';
import { clearStartRun } from '../../../../startRun/clearStartRun';
import { StartRun } from '../../../StartRun/StartRun';
import { RunsList } from '../RunsList';

type Props = {
  readonly session: Session;
  readonly isShown: boolean;
};

export const RunsLanding = ({ session, isShown }: Props) => {
  const sessionId = session.id;
  const isStartOpen = useIsStartRunOpen();
  const isLoaded = useIsSessionCollectionLoaded({ sessionId, collection: 'agents' });
  const runs = useSessionRuns({ session });
  const hasRuns = runs.some((run) => !run.isArchived);
  const [wasStartShown, setWasStartShown] = useState(false);

  const isStartShown = isShown && (isLoaded || isStartOpen) && (isStartOpen || !hasRuns);
  if (isStartShown && !wasStartShown) {
    setWasStartShown(true);
  }

  if (!isShown && !wasStartShown) {
    return null;
  }
  if (isShown && !isLoaded && !isStartOpen) {
    return <PlaceSkeleton shape="rows" page="runs" label="Loading runs" />;
  }
  if (isShown && !isStartShown) {
    return <RunsList session={session} />;
  }
  return (
    <PaneShell page="runs">
      <StartRun
        workspaceId={session.workspaceId}
        sessionId={sessionId}
        onStarted={() => clearStartRun({ sessionId })}
      />
    </PaneShell>
  );
};
