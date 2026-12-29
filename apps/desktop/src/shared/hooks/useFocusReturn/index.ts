import { useEffect, useState, type RefObject } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import { focusedElement } from '../../utils/focusedElement';

const FALLBACK_SELECTOR = '[data-focus-return]';

type Params = {
  readonly rootRef: RefObject<HTMLElement | null>;
};

export const useFocusReturn = ({ rootRef }: Params): void => {
  const [trigger] = useState(focusedElement);

  useEffect(() => {
    const root = rootRef.current;
    appScrollIntoView({ element: root, block: 'nearest' });
    const fallback = root?.closest<HTMLElement>(FALLBACK_SELECTOR) ?? null;
    return () => {
      if (focusedElement() !== null) {
        return;
      }
      const target = trigger !== null && trigger.isConnected ? trigger : fallback;
      if (target === null || !target.isConnected) {
        return;
      }
      target.focus({ preventScroll: true });
    };
  }, [rootRef, trigger]);
};
