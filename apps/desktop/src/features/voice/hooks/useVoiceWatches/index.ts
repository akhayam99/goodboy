import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { isMainWindow } from '../../../workspace/window';
import { checkVoiceWatches } from '../../watch/checkVoiceWatches';
import { showWatchBanner } from '../../watch/showWatchBanner';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { useVoicePorts } from '../useVoicePorts';

const POLL_MS = 60_000;
const SETTLE_MS = 600;

export const useVoiceWatches = (): void => {
  const ports = useVoicePorts();
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));

  useEffect(() => {
    if (!isMainWindow() || workspaceId === null) {
      return;
    }
    let isGone = false;
    let settle: ReturnType<typeof setTimeout> | null = null;
    const check = async (): Promise<void> => {
      const lines = await checkVoiceWatches({ get: useAppStore.getState })({
        workspaceId,
        ports,
        now: Date.now(),
      });
      if (isGone || document.hasFocus()) {
        return;
      }
      for (const line of lines) {
        void showWatchBanner({ line });
      }
    };
    const reloadAndCheck = (): void => {
      void useAppStore
        .getState()
        .loadVoiceWatches({ workspaceId })
        .then(() => check());
    };
    const stopPoll = startPoll({
      run: reloadAndCheck,
      everyMs: POLL_MS,
      gate: 'always',
      isImmediate: true,
    });
    const stopStore = useAppStore.subscribe((state) => {
      const isWaiting = Object.values(state.voiceWatches).some(
        (watch) => watch.state === 'waiting',
      );
      if (!isWaiting || settle !== null) {
        return;
      }
      settle = setTimeout(() => {
        settle = null;
        void check();
      }, SETTLE_MS);
    });
    return () => {
      isGone = true;
      stopPoll();
      stopStore();
      if (settle !== null) {
        clearTimeout(settle);
      }
    };
  }, [workspaceId, ports]);
};
