import { useAppStore } from '../../store';
import { NOTHING_CHANGED } from '../../store/slices/notifications/errorRecovery';
import { awaitLastWords } from './awaitLastWords';
import type { DictationHold } from './dictationTypes';
import { isHoldOpen } from './isHoldOpen';
import { selectionOf } from './selectionOf';
import { selectText } from './selectText';
import { sendBoxOf } from './sendBoxOf';

type Params = {
  readonly hold: DictationHold;
};

type LaterParams = {
  readonly event: Event;
  readonly send: () => void;
};

type EnterParams = {
  readonly event: KeyboardEvent;
};

type ButtonParams = {
  readonly button: HTMLButtonElement;
};

type ClickParams = {
  readonly event: MouseEvent;
};

const SENDING_VARIANTS: ReadonlySet<string> = new Set(['primary', 'secondary', 'danger']);

const isSendButton = ({ button }: ButtonParams): boolean =>
  button.getAttribute('type') === 'submit' || SENDING_VARIANTS.has(button.dataset['variant'] ?? '');

const isEnter = ({ event }: EnterParams): boolean =>
  event.key === 'Enter' && !event.shiftKey && !event.altKey && !event.isComposing;

const sayNotSent = (): void => {
  void useAppStore.getState().reportError({
    title: "Couldn't dictate",
    error: "The last words didn't come, so nothing was sent",
    recovery: NOTHING_CHANGED,
    coalesceKey: 'voice-dictation',
  });
};

const pressEnter = ({ hold }: Params): void => {
  const { element, field } = hold;
  if (element instanceof HTMLInputElement) {
    element.form?.requestSubmit();
    return;
  }
  const value = field.getValue();
  const span = selectionOf({ element }) ?? { start: value.length, end: value.length };
  field.setValue({ value: `${value.slice(0, span.start)}\n${value.slice(span.end)}` });
  selectText({ element, span: { start: span.start + 1, end: span.start + 1 } });
};

export const waitToSend = ({ hold }: Params): (() => void) => {
  const { element, fieldId } = hold;
  const box = sendBoxOf({ element });
  let isWaiting = false;

  const later = ({ event, send }: LaterParams): void => {
    if (isWaiting) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const wait = awaitLastWords({
      fieldId,
      onSettled: ({ outcome }) => {
        isWaiting = false;
        if (outcome === 'cut') {
          sayNotSent();
        }
        if (outcome === 'whole' && isHoldOpen({ hold })) {
          window.setTimeout(send, 0);
        }
      },
    });
    if (wait === null) {
      return;
    }
    isWaiting = true;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onKeyDown = ({ event }: EnterParams): void => {
    if (!isEnter({ event })) {
      return;
    }
    const send = (): void => {
      const again = new KeyboardEvent('keydown', {
        key: event.key,
        code: event.code,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        bubbles: true,
        cancelable: true,
      });
      if (element.dispatchEvent(again)) {
        pressEnter({ hold });
      }
    };
    later({ event, send });
  };

  const onClick = ({ event }: ClickParams): void => {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button !== null && isSendButton({ button })) {
      later({ event, send: () => button.click() });
    }
  };

  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  element.addEventListener('keydown', (event) => onKeyDown({ event }), options);
  box?.addEventListener('click', (event) => onClick({ event }), options);
  return () => listeners.abort();
};
