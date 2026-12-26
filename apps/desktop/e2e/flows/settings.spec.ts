import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('move a model to another weight, turn it off and on again', async ({ page }) => {
  await openScene({ page, scene: 'providers' });
  const heavy = page.getByRole('region', { name: 'Heavy models' });
  const standard = page.getByRole('region', { name: 'Standard models' });

  await heavy.getByRole('listitem', { name: /^Opus 5\.6, Claude/ }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Move to Standard' }).click();
  const moved = standard.getByRole('listitem', { name: /^Opus 5\.6, Claude/ });
  await expect(moved).toContainText('moved');

  await moved.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: /^Turn off/ }).click();
  await expect(moved).toHaveCount(0);

  await page.getByRole('button', { name: /^Off/ }).last().click();
  await page.getByRole('button', { name: 'Turn on Opus 5.6' }).first().click();
  await expect(moved).toBeVisible();
});
