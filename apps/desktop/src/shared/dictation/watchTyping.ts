import { dictationHoldPort } from './dictationHoldPort';
import type { DictationHold } from './dictationTypes';

type Params = {
  readonly element: HTMLElement;
};

const watched = new WeakSet<HTMLElement>();

const holdsOf = ({ element }: Params): ReadonlyArray<DictationHold> =>
  [dictationHoldPort.current, ...dictationHoldPort.awaited].filter(
    (hold): hold is DictationHold => hold !== null && hold.element === element,
  );

export const watchTyping = ({ element }: Params): void => {
  if (watched.has(element)) {
    return;
  }
  watched.add(element);
  element.addEventListener('input', () => {
    const holds = holdsOf({ element });
    if (holds.some((hold) => hold.isWriting)) {
      return;
    }
    for (const hold of holds) {
      hold.hasTyped = true;
    }
  });
  element.addEventListener('compositionstart', () => {
    for (const hold of holdsOf({ element })) {
      hold.isComposing = true;
    }
  });
  element.addEventListener('compositionend', () => {
    for (const hold of holdsOf({ element })) {
      hold.isComposing = false;
      const write = hold.onComposed;
      hold.onComposed = null;
      if (write !== null) {
        window.setTimeout(write, 0);
      }
    }
  });
};
