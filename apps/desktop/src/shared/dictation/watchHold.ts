import type { DictationHold } from './dictationTypes';
import { waitToSend } from './waitToSend';

type Params = {
  readonly hold: DictationHold;
};

export const watchHold = ({ hold }: Params): (() => void) => {
  const { element } = hold;
  const isRegistered = element.hasAttribute('data-dictation-id');
  const stopWaiting = isRegistered ? null : waitToSend({ hold });

  const onInput = (): void => {
    if (!hold.isWriting) {
      hold.hasTyped = true;
    }
  };
  const onComposing = (): void => {
    hold.isComposing = true;
  };
  const onComposed = (): void => {
    hold.isComposing = false;
    const write = hold.onComposed;
    hold.onComposed = null;
    if (write !== null) {
      window.setTimeout(write, 0);
    }
  };

  element.addEventListener('input', onInput);
  element.addEventListener('compositionstart', onComposing);
  element.addEventListener('compositionend', onComposed);
  if (!isRegistered) {
    element.setAttribute('data-dictating', '');
  }
  return () => {
    stopWaiting?.();
    element.removeEventListener('input', onInput);
    element.removeEventListener('compositionstart', onComposing);
    element.removeEventListener('compositionend', onComposed);
    if (!isRegistered) {
      element.removeAttribute('data-dictating');
    }
  };
};
