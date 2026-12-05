import { useEffect } from 'react';

const SCROLL_DELAY_MS = 1200;
const TOP_GAP_PX = 6;

type ScrollerParams = {
  readonly element: Element;
};

const scrollerOf = ({ element }: ScrollerParams): Element | null => {
  let node = element.parentElement;
  while (node !== null) {
    if (getComputedStyle(node).overflowY === 'auto') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

type Params = {
  readonly isReady: boolean;
};

export const useProjectsInBand = ({ isReady }: Params): void => {
  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      const section = document.querySelector('[data-central-column] [aria-label="Projects"]');
      const scroller = section === null ? null : scrollerOf({ element: section });
      if (section === null || scroller === null) {
        return;
      }
      const offset = section.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollBy({ top: offset - TOP_GAP_PX });
    }, SCROLL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isReady]);
};
