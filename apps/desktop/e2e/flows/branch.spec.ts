import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const COMMENT = 'Name the account in the assertion message.';

test('leave a comment on a line of the diff, delete it and undo', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('tab', { name: /^Changes/ }).click();

  await page
    .getByRole('button', { name: /^Comment on new line/ })
    .first()
    .click();
  await page.getByRole('textbox', { name: /^Comment on/ }).fill(COMMENT);
  await page.getByRole('button', { name: 'Add comment' }).click();

  const comment = page.getByRole('article', { name: 'Comment from You' });
  await expect(comment).toContainText(COMMENT);
  await comment.getByRole('button', { name: 'Delete' }).click();
  await expect(comment).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(comment).toContainText(COMMENT);
});

test('fix a comment, push it, merge when checks pass and clean up', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('button', { name: 'Fix 1 comment' }).click();
  await page.getByRole('button', { name: 'Apply fix' }).first().click();
  await page.getByRole('button', { name: 'Push 1 commit' }).first().click();

  await page.getByRole('button', { name: 'Merge when checks pass' }).click();
  const left = page.getByRole('region', { name: 'What is left' });
  await left.getByRole('button', { name: 'Delete folder and branch' }).click();

  await expect(page.getByText(/^Deleted the folder and hl\/fix-duplicate-credit/)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(left.getByRole('button', { name: 'Delete folder and branch' })).toBeVisible();
});

test('merge a pull request that is ready, and be asked first', async ({ page }) => {
  await openScene({ page, scene: 'branch-open', isPlayed: true });
  await page.getByRole('button', { name: 'Squash and merge' }).click();
  const confirm = page.getByRole('dialog', { name: /merge #318/i });
  await expect(confirm.getByRole('button', { name: /merge/i })).toBeEnabled();
});

test('merge a pull request in two presses', async ({ page }) => {
  await openScene({ page, scene: 'branch-open', isPlayed: true });
  await page.getByRole('button', { name: 'Squash and merge' }).click();
  await page
    .getByRole('dialog', { name: /merge #318/i })
    .getByRole('button', { name: 'Merge', exact: true })
    .click();

  await expect(page.getByText('Merged #318 into main.')).toBeVisible();
});

test('see what is left after a merge, with nothing left to merge', async ({ page }) => {
  await openScene({ page, scene: 'branch-merged', isPlayed: true });

  const left = page.getByRole('region', { name: 'What is left' });
  await expect(left.getByRole('button', { name: 'Delete folder and branch' })).toBeEnabled();
  await expect(page.getByText(/^Merged into main/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Squash and merge' })).toHaveCount(0);
});

test('read a plain comment and answer the person by name', async ({ page }) => {
  await openScene({ page, scene: 'branch-open', isPlayed: true });
  const conversation = page.getByRole('region', { name: 'Conversation' });
  await expect(conversation.getByRole('article', { name: 'Comment by dana-r' })).toContainText(
    'does this also cover refunds?',
  );

  await conversation.getByRole('button', { name: 'Reply to dana-r' }).click();

  const box = conversation.getByRole('textbox', { name: 'Write a comment on #318' });
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('@dana-r ');
});

test('send a comment with the keys and see it once', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('tab', { name: 'Pull request' }).click();
  const conversation = page.getByRole('region', { name: 'Conversation' });
  const box = conversation.getByRole('textbox', { name: 'Write a comment on #318' });

  await box.fill('Thanks, the test comes today.');
  await box.press('ControlOrMeta+Enter');

  await expect(box).toHaveValue('');
  const sent = conversation.getByRole('article').filter({ hasText: 'the test comes today' });
  await expect(sent).toHaveCount(1);
});
