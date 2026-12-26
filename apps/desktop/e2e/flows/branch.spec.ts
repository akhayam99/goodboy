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

test('fix a review comment, apply it and push the branch', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page
    .getByRole('button', { name: /^Start fix/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Apply fix' }).first().click();

  await page.getByRole('button', { name: /^Push 2 commits/ }).click();
  const confirm = page.getByRole('dialog', { name: 'Replace the branch on origin?' });
  await confirm.getByRole('button', { name: 'Replace it' }).click();

  await expect(page.getByText('Up to date with origin')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No open comments' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Resolved 1' })).toBeVisible();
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
