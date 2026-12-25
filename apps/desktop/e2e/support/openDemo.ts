import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
  readonly theme?: 'dark' | 'light';
};

export const openDemo = async ({ page, theme = 'dark' }: Params): Promise<void> => {
  await page.goto(`/?scene=demo&theme=${theme}`);
};
