import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('find a setting with everyday words and change it', async ({ page }) => {
  await openScene({ page, scene: 'board-shell', isPlayed: true });
  await page.getByRole('button', { name: /^Search or run/ }).click();
  await page.getByRole('combobox', { name: 'Search or run' }).fill('readable');
  await page
    .getByRole('option', { name: /^More contrast/ })
    .first()
    .click();

  const contrast = page.getByRole('switch', { name: 'More contrast' });
  await expect(contrast).toHaveAttribute('aria-checked', 'false');
  await contrast.click();
  await expect(contrast).toHaveAttribute('aria-checked', 'true');
});

test('go through every page of this Mac', async ({ page }) => {
  await openScene({ page, scene: 'settings-app' });
  const pages = page.getByRole('list', { name: 'This Mac settings' });

  for (const name of [
    'About you',
    'Fido and meetings',
    'Editor, terminal, git',
    'Keyboard shortcuts',
    'Updates and backup',
    'Look and alerts',
  ]) {
    await pages.getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  }
});

test('go to a page of the open workspace from Settings and come back', async ({ page }) => {
  await openScene({ page, scene: 'board-shell' });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page
    .getByRole('list', { name: 'Harborline settings' })
    .getByRole('button', { name: 'Limits' })
    .click();
  await expect(page.getByRole('textbox', { name: 'Limit in dollars' })).toBeVisible();

  await page.getByRole('button', { name: /^Back: / }).click();
  await expect(page.getByRole('heading', { name: 'Look and alerts', level: 1 })).toBeVisible();
});

test('open About you from your name', async ({ page }) => {
  await openScene({ page, scene: 'workspace-page' });
  await page.getByRole('button', { name: 'Robin Hale' }).click();

  const name = page.getByRole('textbox', { name: 'Your name' });
  await expect(name).toHaveValue('Robin Hale');
  await name.fill('Mara Chen');
  await name.press('Enter');
  await expect(page.getByRole('button', { name: 'Mara Chen' })).toBeVisible();
});
