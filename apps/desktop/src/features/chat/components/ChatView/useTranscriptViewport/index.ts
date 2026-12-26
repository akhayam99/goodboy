import { useLayoutEffect, type RefObject } from 'react';
import { listenUserInput, type UserInputHandlers } from '../listenUserInput';

type Params = {
  readonly hostRef: RefObject<HTMLElement | null>;
  readonly scrollerRef: RefObject<HTMLElement | null>;
  readonly onScroll: () => void;
  readonly userInput: UserInputHandlers;
};

export const useTranscriptViewport = ({
  hostRef,
  scrollerRef,
  onScroll,
  userInput,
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
};
