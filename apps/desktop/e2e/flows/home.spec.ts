import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { pressReady } from '../support/pressReady';
import { test } from '../support/test';

const MENUS = [
  { name: 'Add to message', inside: 'Add to message' },
  { name: 'Pick from Tasks', inside: 'Pick from Tasks' },
  { name: 'Projects', inside: 'Auto picks' },
] as const;

const OPENED = '[role="menu"], [role="dialog"], [role="listbox"]';

for (const { name, inside } of MENUS) {
  for (const pressWith of ['mouse', 'keyboard'] as const) {
    test(`the empty box of Home opens ${name} with the ${pressWith}`, async ({ page }) => {
      await openScene({ page, scene: 'home-quiet' });
      const start = page.getByRole('region', { name: 'Start the next thing' });
      await pressReady({ control: start.getByRole('textbox') });
      const menu =
        name === 'Add to message'
          ? start.getByRole('button', { name: inside })
          : start.locator('button', { hasText: inside });
      await expect(menu).toBeVisible();

      if (pressWith === 'mouse') {
        await pressReady({ control: menu });
      }
      if (pressWith === 'keyboard') {
        await menu.focus();
        await page.keyboard.press('Enter');
      }

      await expect(page.locator(OPENED).first()).toBeVisible();
      await expect(start.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
    });
  }
}

test('the empty box of Home folds when you press outside', async ({ page }) => {
  await openScene({ page, scene: 'home-quiet' });
  const start = page.getByRole('region', { name: 'Start the next thing' });
  await pressReady({ control: start.getByRole('textbox') });
  await expect(start.getByRole('button', { name: 'Start', exact: true })).toBeVisible();

  await page.getByRole('heading', { name: 'Pick up where you left off' }).click();

  await expect(start.getByRole('button', { name: 'Start', exact: true })).toHaveCount(0);
});
