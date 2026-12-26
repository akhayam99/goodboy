import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { liveSessionIdsOf } from '../../../../store/runtime/live-work/liveSessionIdsOf';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';
import { stopWorkLabelOf } from '../../../../features/session/stopWorkLabelOf';
import { stopEverything } from '../../../../features/session/stopEverything';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';

type Props = {
  readonly workspaceId: WorkspaceId | undefined;
};

export const StopEverythingButton = ({ workspaceId }: Props) => {
  const sessionIds = useAppStore(useShallow((state) => liveSessionIdsOf({ state, workspaceId })));
  const label = useAppStore((state) => stopWorkLabelOf({ state, workspaceId }));
  const showToast = useShowToast();
  const [isStopping, setIsStopping] = useState(false);
  if (label === null && !isStopping) {
    return null;
  }
  const stop = async (): Promise<void> => {
    setIsStopping(true);
    try {
      await stopEverything({ getState: useAppStore.getState, sessionIds, showToast });
    } finally {
      setIsStopping(false);
    }
  };
  return (
    <Button
      size="xs"
      variant="ghost"
      intent={actionIntentOf({ verb: 'Stop' })}
      isBusy={isStopping}
      busyLabel="Stopping…"
      onClick={() => void stop()}
    >
      {label}
    </Button>
  );
};
