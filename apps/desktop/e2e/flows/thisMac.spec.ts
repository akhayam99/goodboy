import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('find a setting with everyday words and change it', async ({ page }) => {
  await openScene({ page, scene: 'settings-app' });
  await page.getByRole('button', { name: /^Search or run/ }).click();
  await page.getByRole('combobox', { name: 'Search or run' }).fill('notifications off');
  await page
    .getByRole('option', { name: /^Number on the Dock icon/ })
    .first()
    .click();

  const dock = page.getByRole('switch', { name: 'Number on the Dock icon' });
  await expect(dock).toBeVisible();
  const before = await dock.getAttribute('aria-checked');
  await dock.click();
  await expect(dock).not.toHaveAttribute('aria-checked', before ?? '');
});

test('go through every page of this Mac', async ({ page }) => {
  await openScene({ page, scene: 'settings-app' });
  const pages = page.getByRole('list', { name: 'This Mac settings' });

  for (const name of [
    'Voice and meetings',
    'Editor, terminal, git',
    'Keyboard shortcuts',
    'Updates and backup',
    'Look and alerts',
  ]) {
    await pages.getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  }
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
