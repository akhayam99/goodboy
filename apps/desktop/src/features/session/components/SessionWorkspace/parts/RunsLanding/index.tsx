import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { Session } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { agentPlace, useAppStore, useIsSessionCollectionLoaded } from '../../../../../../store';
import { PlaceSkeleton } from '../../../../../../shared/components/PlaceSkeleton';
import { runPlace } from '../../../../../workflows/runPlace';
import { useIsStartRunOpen } from '../../../../hooks/useIsStartRunOpen';
import { latestRunOf } from '../../../../latestRunOf';
import { clearStartRun } from '../../../../startRun/clearStartRun';
import { StartRun } from '../../../StartRun/StartRun';

type Props = {
  readonly session: Session;
  readonly isShown: boolean;
};

export const RunsLanding = ({ session, isShown }: Props) => {
  const sessionId = session.id;
  const navigate = useAppStore((state) => state.navigate);
  const isStartOpen = useIsStartRunOpen();
  const isLoaded = useIsSessionCollectionLoaded({ sessionId, collection: 'agents' });
  const latest = useAppStore(useShallow((state) => latestRunOf({ state, sessionId })));
  const isLeaving = isShown && isLoaded && !isStartOpen && latest !== null;
  const [wasStartShown, setWasStartShown] = useState(false);

  useEffect(() => {
    if (!isLeaving) {
      return;
    }
    navigate({
      to:
        latest.kind === 'lead'
          ? agentPlace({ sessionId, agentId: latest.agentId })
          : runPlace({ sessionId, runId: latest.runId }),
      mode: 'replace',
    });
  }, [isLeaving, latest, navigate, sessionId]);

  const isStartShown = isShown && (isLoaded || isStartOpen) && !isLeaving;
  if (isStartShown && !wasStartShown) {
    setWasStartShown(true);
  }

  if (!isShown && !wasStartShown) {
    return null;
  }
  if (isShown && !isLoaded && !isStartOpen) {
    return <PlaceSkeleton shape="rows" page="runs" label="Loading runs" />;
  }
  if (isLeaving) {
    return null;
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
