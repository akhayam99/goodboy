import { useEffect, useRef } from 'react';

const HEIGHT_PROPERTY = '--card-height';
const STACKED_ATTRIBUTE = 'data-stacked';

export const useStackedCards = () => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (list === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const cards = [...list.children].filter((node) => node instanceof HTMLElement);
    const observer = new ResizeObserver((entries) => {
      entries.forEach(({ target, borderBoxSize }) => {
        const height = borderBoxSize[0]?.blockSize;
        if (height !== undefined && target instanceof HTMLElement) {
          target.style.setProperty(HEIGHT_PROPERTY, `${Math.round(height)}px`);
        }
      });
    });
    cards.forEach((card) => observer.observe(card));
    list.setAttribute(STACKED_ATTRIBUTE, '');
    return () => observer.disconnect();
  }, []);

  return ref;
};
