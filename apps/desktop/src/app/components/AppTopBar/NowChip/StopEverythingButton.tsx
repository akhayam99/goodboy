import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { liveAgentsOf } from '../../../../store/runtime/live-work/liveAgentsOf';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';
import { stopAgentsLabelOf } from '../../../../features/session/stopAgentsLabelOf';
import { stopEverything } from '../../../../features/session/stopEverything';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';

type Props = {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const StopEverythingButton = ({ sessionIds }: Props) => {
  const count = useAppStore((state) =>
    sessionIds.reduce((sum, sessionId) => sum + liveAgentsOf({ state, sessionId }).length, 0),
  );
  const showToast = useShowToast();
  const [isStopping, setIsStopping] = useState(false);
  if (count === 0 && !isStopping) {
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
      {stopAgentsLabelOf({ count })}
    </Button>
  );
};
