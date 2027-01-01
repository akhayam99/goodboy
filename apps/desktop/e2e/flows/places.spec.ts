import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('open Search or run with the keys and reach a place', async ({ page }) => {
  await openScene({ page, scene: 'board-shell', isPlayed: true });
  const searchOrRun = page.getByRole('button', { name: /^Search or run/ });
  const isControl = /Ctrl/.test((await searchOrRun.getAttribute('aria-label')) ?? '');

  await page.keyboard.press(isControl ? 'Control+k' : 'Meta+k');
  await page.getByRole('combobox', { name: 'Search or run' }).fill('storage and search');
  await page
    .getByRole('option', { name: /Storage/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Storage', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Back to app' }).click();
  await expect(page.getByRole('heading', { name: 'Board' })).toBeVisible();
});

test('close a new session with words in it and keep the draft', async ({ page }) => {
  await openScene({ page, scene: 'session-close-ask', isPlayed: true });
  await page.getByRole('button', { name: 'Keep draft' }).click();
  await expect(page.getByText('Keep this draft?')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Goal' })).toHaveValue(/ledger-core postings/);
});

test('undo a cleanup of folders', async ({ page }) => {
  await openScene({ page, scene: 'p25-storage-undo', isPlayed: true });
  const worktrees = page.getByRole('region', { name: 'Worktrees' });
  await expect(worktrees.getByText('Removed 3 folders')).toBeVisible();
  await worktrees.getByRole('button', { name: 'Undo' }).click();
  await expect(worktrees.getByRole('tab', { name: 'To review 3' })).toBeVisible();
});

test('a delete asks first and Escape changes nothing', async ({ page }) => {
  await openScene({ page, scene: 'confirm-session-delete', isPlayed: true });
  await page.getByRole('button', { name: 'Delete' }).click();
  const confirm = page.getByRole('dialog', { name: /^Delete Speed up the payout export/ });
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Speed up the payout export' })).toBeVisible();
});

test('open a place beside a terminal and keep the keys out of the shell', async ({ page }) => {
  await openScene({ page, scene: 'hero-desk' });
  const shell = page.getByRole('textbox', { name: 'Terminal input' });
  const browser = page.getByRole('region', { name: 'Browser' });
  await expect(shell).toBeAttached();

  for (const name of ['Team', 'Workspace', 'Mail', 'Settings']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(shell).toBeAttached();
    await expect(shell).not.toBeFocused();
    await expect(browser.locator(':focus')).toHaveCount(0);
    await expect(page.locator('[data-panel-focused]')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'New terminal' }).click();
});

test('keep the browser as wide as its panel when the place changes', async ({ page }) => {
  await openScene({ page, scene: 'hero-desk' });
  const browser = page.getByRole('region', { name: 'Browser' }).last();
  await expect(browser).toBeVisible();

  for (const name of ['Mail', 'Chat']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect
      .poll(() =>
        browser.evaluate((pane) => {
          const panel = pane.closest('[data-container="drawer"]');
          return (panel?.getBoundingClientRect().right ?? 0) - pane.getBoundingClientRect().right;
        }),
      )
      .toBeLessThan(3);
  }
});
