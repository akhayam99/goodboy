import { RELEASE_FOLLOW_EVENT } from '../../releaseFollowEvent';
import { USER_SCROLL_EVENTS } from './useScrollPin';

type PointerDownParams = {
  readonly target: EventTarget | null;
};

export type UserInputHandlers = {
  readonly onInput: () => void;
  readonly onPointerDown: (params: PointerDownParams) => void;
  readonly onRelease: () => void;
};

type Params = UserInputHandlers & {
  readonly root: HTMLElement;
};

export const listenUserInput = ({
  root,
  onInput,
  onPointerDown,
  onRelease,
}: Params): (() => void) => {
  const handlePointerDown = ({ target, button }: PointerEvent) => {
    if (button !== 0) {
      return;
    }
    onPointerDown({ target });
  };
  for (const name of USER_SCROLL_EVENTS) {
    root.addEventListener(name, onInput, { passive: true });
  }
  root.addEventListener('pointerdown', handlePointerDown, { passive: true });
  root.addEventListener(RELEASE_FOLLOW_EVENT, onRelease);
  return () => {
    for (const name of USER_SCROLL_EVENTS) {
      root.removeEventListener(name, onInput);
    }
    root.removeEventListener('pointerdown', handlePointerDown);
    root.removeEventListener(RELEASE_FOLLOW_EVENT, onRelease);
  };
};
