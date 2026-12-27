import type { Page } from '@playwright/test';

const FRAMES_PER_ROW = 3;

type Params = {
  readonly page: Page;
  readonly forMs: number;
  readonly isGrowing?: boolean;
};

export const chatTopsOf = async ({
  page,
  forMs,
  isGrowing = false,
}: Params): Promise<ReadonlyArray<number>> =>
  page.evaluate(
    ({ length, hasNewRows, everyFrames }) =>
      new Promise<ReadonlyArray<number>>((resolve, reject) => {
        const content = document.querySelector('[data-scroll-content]');
        const scroller = content?.closest('[data-scroll-viewport]') ?? null;
        if (content === null || scroller === null) {
          reject(new Error('the page has no chat'));
          return;
        }
        const tops: Array<number> = [];
        const since = performance.now();
        const look = (): void => {
          tops.push(Math.round(scroller.scrollTop));
          if (performance.now() - since > length) {
            resolve(tops);
            return;
          }
          if (hasNewRows && tops.length % everyFrames === 0) {
            const row = document.createElement('li');
            row.textContent = 'Read one more posting in ledger-core';
            content.append(row);
          }
          requestAnimationFrame(() => setTimeout(look, 0));
        };
        look();
      }),
    { length: forMs, hasNewRows: isGrowing, everyFrames: FRAMES_PER_ROW },
  );
