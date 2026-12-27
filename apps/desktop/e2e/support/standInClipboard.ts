import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export const standInClipboard = async ({ page }: Params): Promise<void> => {
  await page.addInitScript(() => {
    let kept = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: () => Promise.resolve(kept),
        writeText: (text: string) => {
          kept = text;
          return Promise.resolve();
        },
      },
    });
  });
};
