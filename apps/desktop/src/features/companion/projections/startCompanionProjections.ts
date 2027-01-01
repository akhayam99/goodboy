import type { UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { startPoll } from '../../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../../store/store';
import { isMainWindow } from '../../workspace/window';
import { bridgeLinkHint, type BridgeHint } from '../bridge';
import { isPhoneExpected } from './isPhoneExpected';
import { publishProjections } from './publishProjections';

export const HINT_RETRY_MS = 5_000;

export const startCompanionProjections = async (): Promise<UnlistenFn> => {
  if (!isTauriRuntime() || !isMainWindow()) {
    return () => undefined;
  }
  let hint: BridgeHint | null = null;
  let stopPublishing: (() => void) | null = null;
  let stopAsking: (() => void) | null = null;

  const follow = (): void => {
    const isExpected = isPhoneExpected({ state: useAppStore.getState(), hint });
    if (isExpected && stopPublishing === null) {
      stopPublishing = publishProjections();
      return;
    }
    if (!isExpected && stopPublishing !== null) {
      stopPublishing();
      stopPublishing = null;
    }
  };

  const ask = async (): Promise<void> => {
    try {
      hint = await bridgeLinkHint();
    } catch (error) {
      console.error('[companion] phone hint failed', error);
      return;
    }
    if (stopAsking === null) {
      return;
    }
    stopAsking();
    follow();
  };

  const unsubscribe = useAppStore.subscribe((now, before) => {
    if (
      now.companionPhones !== before.companionPhones ||
      now.companionHint !== before.companionHint ||
      now.isCompanionPageOpen !== before.isCompanionPageOpen
    ) {
      follow();
    }
  });
  stopAsking = startPoll({
    run: () => void ask(),
    everyMs: HINT_RETRY_MS,
    gate: 'always',
    isImmediate: true,
  });
  follow();

  return () => {
    unsubscribe();
    stopAsking?.();
    stopAsking = null;
    stopPublishing?.();
    stopPublishing = null;
  };
};
