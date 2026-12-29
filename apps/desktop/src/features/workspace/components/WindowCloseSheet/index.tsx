import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { endedWaitingRunsOf } from '../../../../store/runtime/live-work/endedWaitingRunsOf';
import { liveWorkCountOf } from '../../../../store/runtime/live-work/liveWorkCountOf';
import { startingAnswers } from '../../../../store/slices/open-questions/startingAnswers';
import { stopWork } from '../../../../store/runtime/live-work/stopWork';
import { isOffered } from '../../../../shared/platform/isOffered';
import { closeWindowNow, isMainWindow } from '../../window';
import { setWindowCloseGuard } from '../../windowCloseGuard';
import { LeaveSheet } from './LeaveSheet';
import { windowCloseCopyOf } from './windowCloseCopyOf';

type Ask = Readonly<{
  count: number;
  isStuck: boolean;
}>;

type Props = {
  readonly initialAsk?: Ask | null;
};

export const WindowCloseSheet = ({ initialAsk = null }: Props) => {
  const [ask, setAsk] = useState<Ask | null>(initialAsk);
  const [isStopping, setIsStopping] = useState(false);

  useEffect(
    () =>
      setWindowCloseGuard({
        guard: async () => {
          if (isMainWindow() && isOffered({ thing: 'runningWithNoWindow' })) {
            return 'hide';
          }
          await useAppStore.getState().settleHeldAnswers();
          const keptRuns = await endedWaitingRunsOf({ state: useAppStore.getState() });
          const agents =
            liveWorkCountOf({ state: useAppStore.getState(), keptRuns }).agents +
            startingAnswers.count();
          if (agents === 0) {
            return 'close';
          }
          setAsk({ count: agents, isStuck: false });
          return 'hold';
        },
      }),
    [],
  );

  if (ask === null) {
    return null;
  }

  const copy = windowCloseCopyOf(ask);

  const stopAndClose = async () => {
    if (ask.isStuck) {
      await closeWindowNow();
      return;
    }
    setIsStopping(true);
    try {
      const { stillRunning } = await stopWork({
        getState: useAppStore.getState,
        scope: { kind: 'all' },
        reason: 'leave',
      });
      if (stillRunning > 0) {
        setAsk({ count: stillRunning, isStuck: true });
        return;
      }
      await closeWindowNow();
    } finally {
      setIsStopping(false);
    }
  };

  return (
    <LeaveSheet
      copy={copy}
      isStopping={isStopping}
      onCancel={() => setAsk(null)}
      onConfirm={() => void stopAndClose()}
    />
  );
};
