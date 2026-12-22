import { useEffect } from 'react';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { startPoll } from '../../../../shared/lib/usePoll/startPoll';
import { loadVoiceEngine } from '../../loadVoiceEngine';
import { checkAwayWatches } from '../../watch/checkAwayWatches';
import { checkVoiceWatches } from '../../watch/checkVoiceWatches';
import { showWatchBanner } from '../../watch/showWatchBanner';
import { voiceWorkspaceOf } from '../../voiceWorkspaceOf';
import { useVoiceEnv } from '../useVoiceEnv';

const POLL_MS = 60_000;
const SETTLE_MS = 600;

export const useVoiceWatches = (): void => {
  const env = useVoiceEnv();
  const workspaceId = useAppStore((state) => voiceWorkspaceOf({ state }));

  useEffect(() => {
    let isGone = false;
    let settle: ReturnType<typeof setTimeout> | null = null;
    const hasWaiting = (): boolean =>
      Object.values(useAppStore.getState().voiceWatches).some((watch) => watch.state === 'waiting');
    const hasWaitingHere = (): boolean =>
      Object.values(useAppStore.getState().voiceWatches).some(
        (watch) => watch.workspaceId === workspaceId && watch.state === 'waiting',
      );
    const checkAway = async (): Promise<void> => {
      const lines = await checkAwayWatches({ get: useAppStore.getState })({ now: Date.now() });
      for (const line of lines) {
        if (document.hasFocus()) {
          env.showToast({ kind: 'info', message: line });
          continue;
        }
        void showWatchBanner({ line });
      }
    };
    const check = async (): Promise<void> => {
      if (!hasWaitingHere()) {
        return;
      }
      const engine = await loadVoiceEngine().catch((error: unknown) => {
        console.warn(`voice engine load failed: ${formatError(error)}`);
        return null;
      });
      if (engine === null || isGone) {
        return;
      }
      const lines = await checkVoiceWatches({ get: useAppStore.getState })({
        ports: engine.portsOf({ env }),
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
        .then(() => Promise.all([check(), checkAway()]));
    };
    const pollWaiting = (): void => {
      if (hasWaiting()) {
        reloadAndCheck();
      }
    };
    reloadAndCheck();
    window.addEventListener('focus', reloadAndCheck);
    const stopPoll = startPoll({
      run: pollWaiting,
      everyMs: POLL_MS,
      gate: 'always',
      isImmediate: false,
    });
    const stopStore = useAppStore.subscribe(() => {
      if (settle !== null || !hasWaitingHere()) {
        return;
      }
      settle = setTimeout(() => {
        settle = null;
        void check();
      }, SETTLE_MS);
    });
    return () => {
      isGone = true;
      window.removeEventListener('focus', reloadAndCheck);
      stopPoll();
      stopStore();
      if (settle !== null) {
        clearTimeout(settle);
      }
    };
  }, [workspaceId, env]);
};
