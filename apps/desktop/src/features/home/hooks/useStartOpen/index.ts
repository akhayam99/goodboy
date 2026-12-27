import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { useEscapeLayer } from '@goodboy/ui';

type FocusParams = {
  readonly event: FocusEvent<HTMLElement>;
};

type ClickParams = {
  readonly event: MouseEvent<HTMLElement>;
};

type StartOpen = Readonly<{
  isOpen: boolean;
  sectionRef: RefObject<HTMLElement | null>;
  takeFocus: (params: FocusParams) => void;
  takeClick: (params: ClickParams) => void;
}>;

type SettleParams = {
  readonly event: Event;
};

export const useStartOpen = (): StartOpen => {
  const [isOpen, setIsOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const insideRef = useRef(new WeakSet<Event>());

  useEscapeLayer(() => {
    setIsOpen(false);
    sectionRef.current
      ?.closest<HTMLElement>('[data-home-briefing]')
      ?.focus({ preventScroll: true });
  }, isOpen);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let isPressed = false;
    const settle = ({ event }: SettleParams): void => {
      const isInside =
        insideRef.current.has(event) ||
        sectionRef.current?.contains(document.activeElement) === true;
      if (!isInside) {
        setIsOpen(false);
      }
    };
    const onUp = (): void => {
      isPressed = false;
    };
    const listeners = new AbortController();
    const { signal } = listeners;
    document.addEventListener(
      'focusin',
      (event) => {
        if (!isPressed) {
          settle({ event });
        }
      },
      { signal },
    );
    document.addEventListener('click', (event) => settle({ event }), { signal });
    document.addEventListener(
      'pointerdown',
      () => {
        isPressed = true;
      },
      { signal, capture: true },
    );
    document.addEventListener('pointerup', onUp, { signal, capture: true });
    document.addEventListener('pointercancel', onUp, { signal, capture: true });
    return () => listeners.abort();
  }, [isOpen]);

  useEffect(() => () => setIsOpen(false), []);

  return {
    isOpen,
    sectionRef,
    takeFocus: ({ event }) => {
      insideRef.current.add(event.nativeEvent);
      if (event.target.closest('[data-start-microphone]') === null) {
        setIsOpen(true);
      }
    },
    takeClick: ({ event }) => {
      insideRef.current.add(event.nativeEvent);
    },
  };
};
