import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
  readonly scene: string;
  readonly isPlayed?: boolean;
};

export const openScene = async ({ page, scene, isPlayed = false }: Params): Promise<void> => {
  await page.goto(`/?scene=${scene}${isPlayed ? '&director=1' : ''}`);
};
