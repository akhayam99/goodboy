import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export const sidewaysScroll = async ({ page }: Params): Promise<number> =>
  page.evaluate(() => {
    const documents = [
      document,
      ...[...document.querySelectorAll('iframe')].map((frame) => frame.contentDocument),
    ];
    return Math.max(
      ...documents.map((entry) => {
        const root = entry?.documentElement;
        return root === undefined ? 0 : root.scrollWidth - root.clientWidth;
      }),
    );
  });
