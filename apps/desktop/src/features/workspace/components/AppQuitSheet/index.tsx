import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { CHECK_STATE } from '../../../../store/slices/notifications/errorRecovery';
import { stopWork } from '../../../../store/runtime/live-work/stopWork';
import { turnEventsSaved } from '../../../../store/slices/transcripts/queue';
import { confirmAppQuit, listenAppQuit } from '../../appQuit';
import { LeaveSheet } from '../WindowCloseSheet/LeaveSheet';
import { appQuitCopyOf } from '../WindowCloseSheet/windowCloseCopyOf';

export const AppQuitSheet = () => {
  const [count, setCount] = useState<number | null>(null);
  const [isStopping, setIsStopping] = useState(false);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    let isCurrent = true;
    let stop: () => void = () => undefined;
    void listenAppQuit({
      onAsk: ({ count: asked }) => {
        void useAppStore.getState().settleHeldAnswers();
        setCount(asked);
      },
      onStop: async () => {
        const stopped = await stopWork({
          getState: useAppStore.getState,
          scope: { kind: 'all' },
          reason: 'leave',
        });
        await turnEventsSaved();
        return stopped;
      },
    }).then((off) => {
      if (!isCurrent) {
        off();
        return;
      }
      stop = off;
    });
    return () => {
      isCurrent = false;
      stop();
    };
  }, []);

  if (count === null) {
    return null;
  }

  const stopAndQuit = async (): Promise<void> => {
    setIsStopping(true);
    try {
      await confirmAppQuit();
    } catch (error) {
      setIsStopping(false);
      void reportError({ recovery: CHECK_STATE, title: "Couldn't quit Goodboy", error });
    }
  };

  return (
    <LeaveSheet
      copy={appQuitCopyOf({ count })}
      isStopping={isStopping}
      onCancel={() => setCount(null)}
      onConfirm={() => void stopAndQuit()}
    />
  );
};
