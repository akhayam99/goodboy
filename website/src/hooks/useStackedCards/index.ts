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
    const observer = new ResizeObserver(() => {
      cards.forEach((card) => {
        card.style.setProperty(HEIGHT_PROPERTY, `${card.offsetHeight}px`);
      });
    });
    cards.forEach((card) => observer.observe(card));
    list.setAttribute(STACKED_ATTRIBUTE, '');
    return () => observer.disconnect();
  }, []);

  return ref;
};
