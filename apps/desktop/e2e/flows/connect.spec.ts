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

test('renew a missing key under its own row in Accounts', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openScene({ page, scene: 'accounts-repair' });
  const tools = page.getByRole('region', { name: 'Code and tasks' });
  await expect(tools.getByRole('button', { name: 'Linear, Key missing' })).toBeVisible();

  await tools.getByRole('listitem').filter({ hasText: 'Linear' }).getByText('Renew').click();
  const frame = tools.getByRole('region', { name: 'Connect Linear' });
  await frame.getByRole('button', { name: 'I have a key' }).click();
  await page.evaluate(() => navigator.clipboard.writeText('stand-in-key'));
  await frame.getByRole('button', { name: 'Paste' }).click();

  await expect(frame.getByText('Checked and saved')).toBeVisible();
  await tools.getByRole('button', { name: 'Close' }).click();
  await expect(tools.getByRole('button', { name: 'Linear, Works' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Accounts' })).toBeVisible();
});

test('add a tool from Accounts and stay on the page', async ({ page }) => {
  await openScene({ page, scene: 'accounts-list' });
  await page.getByRole('button', { name: 'Connect Slack' }).click();
  const frame = page.getByRole('region', { name: 'Connect Slack' });
  await expect(frame.getByRole('button', { name: 'Open Slack' })).toBeVisible();
  await frame.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('button', { name: 'Connect Slack' })).toBeVisible();
});

test('a chat asks for the tool an agent misses, and gives its place back', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openScene({ page, scene: 'connect-chat-need' });
  await expect(page.getByText("Linear isn't connected here")).toBeVisible();
  await page.getByRole('button', { name: 'Connect Linear' }).click();
  const frame = page.getByRole('region', { name: 'Connect Linear' });
  await frame.getByRole('button', { name: 'I have a key' }).click();
  await page.evaluate(() => navigator.clipboard.writeText('stand-in-key'));
  await frame.getByRole('button', { name: 'Paste' }).click();
  await expect(frame.getByText('Checked and saved')).toBeVisible();
  await frame.getByRole('button', { name: 'Close' }).click();
  await expect(frame).toHaveCount(0);
  await expect(page.getByText("Linear isn't connected here")).toHaveCount(0);
});
