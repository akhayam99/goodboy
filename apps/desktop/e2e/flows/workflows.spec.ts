import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('read why a run cannot start, by keyboard and by pointer', async ({ page }) => {
  await openScene({ page, scene: 'workflow-studio' });
  await page.getByRole('button', { name: 'Open Trace and fix' }).click();
  const name = page.getByPlaceholder('Untitled workflow');
  await name.fill('');

  const start = page.getByRole('button', { name: 'Start a run' });
  await expect(start).toHaveAttribute('aria-disabled', 'true');
  await name.press('Tab');
  await expect(start).toBeFocused();
  await expect(page.getByRole('tooltip')).toHaveText('Name the workflow first');
  await page.keyboard.press('Enter');
  await expect(start).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByText('Name the workflow first')).toHaveCount(0);
  await start.hover();
  await expect(page.getByText('Name the workflow first')).toBeVisible();
});
