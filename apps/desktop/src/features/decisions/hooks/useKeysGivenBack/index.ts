import { useEffect, useRef } from 'react';
import { listenToLeftKeys } from '../../../../shared/keyboard/dispatcher';
import { keyOwnerOf } from '../../../../shared/keyboard/keyOwnerOf';
import { useAppStore } from '../../../../store';
import { DECISION_KEYS_AFTER_MS } from '../../decisionKeyActionOf';

type KeyParams = {
  readonly event: KeyboardEvent;
};

type Params = {
  readonly canHear: (params: KeyParams) => boolean;
  readonly onKeyDown: (params: KeyParams) => void;
};

type Card = Readonly<{
  canHear: (params: KeyParams) => boolean;
}>;

const cards = new Set<Card>();

const OPENER = 'button[aria-expanded]';

const isOverlayOn = (): boolean => keyOwnerOf({ state: useAppStore.getState() }) === 'overlay';

const isLeftForTheCard = ({ event }: KeyParams): boolean => {
  const { target } = event;
  if (target === document.body || target === document.documentElement) {
    return true;
  }
  return target instanceof Element && target.matches(OPENER) && /^[1-9]$/.test(event.key);
};

export const useKeysGivenBack = ({ canHear, onKeyDown }: Params): void => {
  const latest = useRef({ canHear, onKeyDown });
  latest.current = { canHear, onKeyDown };
  useEffect(() => {
    let closedAt: number | null = null;
    const card: Card = {
      canHear: ({ event }) =>
        closedAt !== null &&
        performance.now() - closedAt >= DECISION_KEYS_AFTER_MS &&
        latest.current.canHear({ event }),
    };
    cards.add(card);
    const stopListening = listenToLeftKeys({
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
          if (event.defaultPrevented || !isLeftForTheCard({ event })) {
            return;
          }
          const hearing = [...cards].filter((each) => each.canHear({ event }));
          if (hearing.length === 1 && hearing[0] === card) {
            latest.current.onKeyDown({ event });
          }
        },
      },
    });
    return () => {
      cards.delete(card);
      stopListening();
    };
  }, []);
};
