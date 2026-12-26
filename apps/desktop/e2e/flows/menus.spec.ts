import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SESSION = 'Draft the payout delay notice for the help center';

test('a session is archived first, and only then can be deleted', async ({ page }) => {
  await openScene({ page, scene: 'board-shell', isPlayed: true });
  const row = page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('button', { name: new RegExp(`^${SESSION}`) });

  await row.click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: /^Delete/ })).toHaveCount(0);
  await page.getByRole('menuitem', { name: /^Archive/ }).click();
  await expect(row).toHaveCount(0);

  await page.getByRole('button', { name: /^Archive/ }).click();
  await page.getByText(SESSION).first().click({ button: 'right' });
  await expect(page.getByRole('menuitem', { name: /^Delete/ })).toBeVisible();
  await page.getByRole('menuitem', { name: /^Restore/ }).click();
  await expect(row).toBeVisible();
});

test('the same list opens from the keys and from a right click', async ({ page }) => {
  await openScene({ page, scene: 'board-shell', isPlayed: true });
  const row = page
    .getByRole('navigation', { name: 'Places' })
    .getByRole('button', { name: new RegExp(`^${SESSION}`) });
  const items = page.getByRole('menuitem');

  await row.click({ button: 'right' });
  const fromClick = await items.allTextContents();
  await page.keyboard.press('Escape');
  await expect(items).toHaveCount(0);
  await row.focus();
  await page.keyboard.press('Shift+F10');

  await expect(items).toHaveText(fromClick);
});
