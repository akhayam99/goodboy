import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { useSettledKey } from '../../../../shared/hooks/useSettledKey';

type Params = {
  readonly shownKey: string | null;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

type ClickParams = {
  readonly event: MouseEvent<HTMLElement>;
};

export type PressGuard = Readonly<{
  isArmed: boolean;
  noteDown: () => void;
  noteKey: (params: KeyParams) => void;
  isEarly: (params: ClickParams) => boolean;
}>;

export const usePressGuard = ({ shownKey }: Params): PressGuard => {
  const isArmed = useSettledKey({ key: shownKey });
  const isDownEarly = useRef(false);
  return {
    isArmed,
    noteDown: () => {
      isDownEarly.current = !isArmed;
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
      }
      return wasEarly;
    },
  };
};
