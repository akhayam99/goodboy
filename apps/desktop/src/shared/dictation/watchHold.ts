import type { DictationHold } from './dictationTypes';
import { waitToSend } from './waitToSend';
import { watchTyping } from './watchTyping';

type Params = {
  readonly hold: DictationHold;
};

export const watchHold = ({ hold }: Params): (() => void) => {
  const { element } = hold;
  watchTyping({ element });
  if (element.hasAttribute('data-dictation-id')) {
    return () => undefined;
  }
  const stopWaiting = waitToSend({ hold });
  element.setAttribute('data-dictating', '');
  return () => {
    stopWaiting();
    element.removeAttribute('data-dictating');
  };
};
