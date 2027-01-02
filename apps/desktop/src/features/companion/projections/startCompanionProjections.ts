import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from '../../../shared/lib/isTauriRuntime';
import { startPoll } from '../../../shared/lib/usePoll/startPoll';
import { useAppStore } from '../../../store/store';
import { isMainWindow } from '../../workspace/window';
import { setSendGeneration } from '../actions/sendSequence';
import { bridgeLinkHint, type BridgeHint } from '../bridge';
import { publishProjections } from './publishProjections';

export const HINT_RETRY_MS = 5_000;
export const PHONES_CHANGED_EVENT = 'bridge://phones-changed';

type SettleParams = {
  readonly answer: BridgeHint;
};

export const startCompanionProjections = async (): Promise<UnlistenFn> => {
  if (!isTauriRuntime() || !isMainWindow()) {
    return () => undefined;
  }
  setSendGeneration({ value: Date.now().toString(36) });
  let hint: BridgeHint | null = null;
  let question = 0;
  let stopPublishing: (() => void) | null = null;
  let stopAsking: (() => void) | null = null;

  const follow = (): void => {
    const { isCompanionPageOpen } = useAppStore.getState();
    const isPhoneExpected = isCompanionPageOpen || (hint?.priorPhoneCount ?? 0) > 0;
    if (isPhoneExpected && stopPublishing === null) {
      stopPublishing = publishProjections();
      return;
    }
    if (!isPhoneExpected && stopPublishing !== null) {
      stopPublishing();
      stopPublishing = null;
    }
  };

  const settle = ({ answer }: SettleParams): void => {
    question += 1;
    stopAsking?.();
    stopAsking = null;
    hint = answer;
    follow();
  };

  const ask = async (): Promise<void> => {
    const mine = question;
    try {
      const answer = await bridgeLinkHint();
      if (mine === question) {
        settle({ answer });
      }
    } catch (error) {
      console.error('[companion] phone hint failed', error);
    }
  };

  const startAsking = (): void => {
    question += 1;
    stopAsking?.();
    stopAsking = startPoll({
      run: () => void ask(),
      everyMs: HINT_RETRY_MS,
      gate: 'always',
      isImmediate: true,
    });
  };

  const unsubscribe = useAppStore.subscribe((now, before) => {
    if (now.companionHint !== before.companionHint && now.companionHint !== null) {
      settle({ answer: now.companionHint });
      return;
    }
    if (now.isCompanionPageOpen !== before.isCompanionPageOpen) {
      follow();
    }
  });
  const stopListening = await listen(PHONES_CHANGED_EVENT, startAsking);
  startAsking();
  follow();

  return () => {
    question += 1;
    stopListening();
    unsubscribe();
    stopAsking?.();
    stopAsking = null;
    stopPublishing?.();
    stopPublishing = null;
  };
};
