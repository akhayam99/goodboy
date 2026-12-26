import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('paste a token of GitLab and see what it can do', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openScene({ page, scene: 'connect-gitlab-open' });
  const frame = page.getByRole('region', { name: 'Connect GitLab' });
  await frame.getByRole('button', { name: 'I have a token' }).click();
  await expect(frame.getByLabel('token')).toBeFocused();

  await page.evaluate(() => navigator.clipboard.writeText('stand-in-token'));
  await frame.getByRole('button', { name: 'Paste' }).click();

  await expect(frame.getByText('Checked and saved')).toBeVisible();
  await expect(frame.getByText('14 projects, payments-api is one of them')).toBeVisible();
  await expect(frame.getByLabel('token')).toHaveCount(0);
});

test('a token that can only read is kept with the keyboard alone', async ({ page }) => {
  await openScene({ page, scene: 'connect-gitlab-weak' });
  const frame = page.getByRole('region', { name: 'Connect GitLab' });
  await expect(
    frame.getByText("This token can read, but it can't open merge requests"),
  ).toBeVisible();
  const keep = frame.getByRole('button', { name: 'Keep it for reading' });
  await page.keyboard.press('Tab');
  while (!(await keep.evaluate((node) => node === document.activeElement))) {
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Enter');
  await expect(frame.getByText('Checked and saved')).toBeVisible();
});

test('GitHub waits for the person with the code in view', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openScene({ page, scene: 'connect-github-code' });
  const frame = page.getByRole('region', { name: 'Connect GitHub' });
  await frame.getByRole('button', { name: 'Copy and open GitHub' }).click();
  await expect(frame.getByText('Code WDJB-MJHT is copied')).toBeVisible();
  await expect(frame.getByText('Waiting for you on github.com')).toBeVisible();
});
