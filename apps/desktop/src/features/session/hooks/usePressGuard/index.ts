import {
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { usePlaceWatch } from '../../../../shared/hooks/usePlaceWatch';
import { useSettledKey } from '../../../../shared/hooks/useSettledKey';

type Params = {
  readonly shownKey: string | null;
  readonly rootRef: RefObject<HTMLElement | null>;
};

type DownParams = {
  readonly event: PointerEvent<HTMLElement>;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

type ClickParams = {
  readonly event: MouseEvent<HTMLElement>;
};

export type PressGuard = Readonly<{
  isArmed: boolean;
  noteDown: (params: DownParams) => void;
  noteKey: (params: KeyParams) => void;
  isEarly: (params: ClickParams) => boolean;
}>;

export const usePressGuard = ({ shownKey, rootRef }: Params): PressGuard => {
  const isArmed = useSettledKey({ key: shownKey });
  const watchRef = usePlaceWatch({ rootRef, rootKey: 'root' });
  const isDownEarly = useRef(false);
  return {
    isArmed,
    noteDown: ({ event }) => {
      isDownEarly.current = !isArmed || watchRef.current?.isStill({ press: event }) === false;
    },
    noteKey: ({ event }) => {
      isDownEarly.current = !isArmed || event.repeat;
    },
    isEarly: ({ event }) => {
      const wasEarly = !isArmed || isDownEarly.current;
      isDownEarly.current = false;
      if (wasEarly) {
        event.preventDefault();
        event.stopPropagation();
        watchRef.current?.refuse();
      }
      return wasEarly;
    },
  };
};
