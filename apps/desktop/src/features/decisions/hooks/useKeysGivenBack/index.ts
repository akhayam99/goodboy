import { useEffect, useRef } from 'react';
import { listenToLeftKeys } from '../../../../shared/keyboard/dispatcher';
import { keyOwnerOf } from '../../../../shared/keyboard/keyOwnerOf';
import { useAppStore } from '../../../../store';
import { DECISION_KEYS_AFTER_MS } from '../../decisionKeyActionOf';

type KeyParams = {
  readonly event: KeyboardEvent;
};

type Params = {
  readonly onKeyDown: (params: KeyParams) => void;
};

const OPENER = 'button[aria-expanded]';

const isOverlayOn = (): boolean => keyOwnerOf({ state: useAppStore.getState() }) === 'overlay';

const isLeftForTheCard = ({ event }: KeyParams): boolean => {
  const { target } = event;
  if (target === document.body || target === document.documentElement) {
    return true;
  }
  return target instanceof Element && target.matches(OPENER) && /^[1-9]$/.test(event.key);
};

export const useKeysGivenBack = ({ onKeyDown }: Params): void => {
  const latest = useRef(onKeyDown);
  latest.current = onKeyDown;
  useEffect(() => {
    let closedAt: number | null = null;
    return listenToLeftKeys({
      listener: {
        onPress: ({ key }) => {
          if (isOverlayOn()) {
            closedAt = performance.now();
            return;
          }
          if (key === null || key === 'Tab') {
            closedAt = null;
          }
        },
        onLeftKey: ({ event }) => {
          const isReady =
            closedAt !== null && performance.now() - closedAt >= DECISION_KEYS_AFTER_MS;
          if (isReady && !event.defaultPrevented && isLeftForTheCard({ event })) {
            latest.current({ event });
          }
        },
      },
    });
  }, []);
};
