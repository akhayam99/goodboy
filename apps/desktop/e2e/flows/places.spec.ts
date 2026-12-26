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
    .getByRole('option', { name: /Storage and search/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Storage and search', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Back to app' }).click();
  await expect(page.getByRole('heading', { name: 'Board' })).toBeVisible();
});

test('set up the app and connect Linear', async ({ page }) => {
  await openScene({ page, scene: 'story-bring', isPlayed: true });
  const setup = page.getByRole('dialog', { name: 'Goodboy setup' });

  await setup.getByRole('button', { name: 'Sign in' }).first().click();
  await setup.getByRole('button', { name: /^Continue/ }).click();
  await setup.getByRole('button', { name: /^Create workspace/ }).click();
  await expect(setup.getByRole('heading', { name: 'Write your first task' })).toBeFocused();
  await setup.getByRole('button', { name: /^Connect Linear or Jira/ }).click();
  await setup.getByRole('button', { name: 'Connect Linear', exact: true }).click();

  await expect(setup).toHaveCount(0);
  await expect(page.getByRole('option', { name: /^HBL-412 / })).toBeVisible();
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
