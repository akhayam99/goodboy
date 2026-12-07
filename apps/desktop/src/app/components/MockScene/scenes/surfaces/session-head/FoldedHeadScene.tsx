import { useEffect, type ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

const TRY_EVERY_MS = 300;

const TICKS = 100;

const READ_PX = 48;

const isFolded = (): boolean =>
  document.querySelector('[data-session-head-band][data-head-fold="folded"]') !== null;

const readDown = (): void => {
  const viewport = document.querySelector<HTMLElement>(
    '[data-session-head-frame] [data-page-scroller]',
  );
  if (viewport === null) {
    return;
  }
  viewport.scrollTop = 0;
  viewport.dispatchEvent(new Event('scroll'));
  viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: READ_PX, bubbles: true }));
  viewport.scrollTop = READ_PX;
  viewport.dispatchEvent(new Event('scroll'));
};

export const FoldedHeadScene = ({ children }: Props) => {
  useEffect(() => {
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      if (isFolded() || ticks > TICKS) {
        window.clearInterval(timer);
        return;
      }
      readDown();
    }, TRY_EVERY_MS);
    return () => window.clearInterval(timer);
  }, []);
  return children;
};
