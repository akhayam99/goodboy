import { useLayoutEffect, type RefObject } from 'react';
import { listenUserInput, type UserInputHandlers } from '../listenUserInput';

type AskParams = {
  readonly isAskOpen: boolean;
};

type ViewportPin = Readonly<{
  scrollerRef: RefObject<HTMLElement | null>;
  onScroll: () => void;
  userInput: UserInputHandlers;
  holdForAsk: (params: AskParams) => void;
}>;

type Params = {
  readonly hostRef: RefObject<HTMLElement | null>;
  readonly pin: ViewportPin;
  readonly isAskOpen: boolean;
};

export const useTranscriptViewport = ({
  hostRef,
  pin: { scrollerRef, onScroll, userInput, holdForAsk },
  isAskOpen,
}: Params): void => {
  useLayoutEffect(() => {
    const inputRoot = hostRef.current;
    const viewport = inputRoot?.querySelector<HTMLDivElement>('[data-scroll-viewport]');
    if (inputRoot == null || viewport == null) {
      return;
    }
    scrollerRef.current = viewport;
    viewport.addEventListener('scroll', onScroll, { passive: true });
    const stopInput = listenUserInput({ root: inputRoot, ...userInput });
    return () => {
      viewport.removeEventListener('scroll', onScroll);
      stopInput();
    };
  }, [hostRef, scrollerRef, onScroll, userInput]);

  useLayoutEffect(() => holdForAsk({ isAskOpen }), [holdForAsk, isAskOpen]);
};
