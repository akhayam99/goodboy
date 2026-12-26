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

test('press Fix now, and keep the comment with the reason when no fix can start', async ({
  page,
}) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('tab', { name: /^Changes/ }).click();
  await page
    .getByRole('button', { name: /^Comment on new line/ })
    .first()
    .click();
  await page.getByRole('textbox', { name: /^Comment on/ }).fill(COMMENT);
  await page.getByRole('button', { name: 'Fix now' }).click();

  const comment = page.getByRole('article', { name: 'Comment from You' });
  await expect(comment).toContainText(COMMENT);
  await expect(comment.getByRole('alert')).toContainText(
    "The comment is saved, but the fix didn't start",
  );
  await expect(comment.getByRole('button', { name: 'Edit' })).toBeVisible();
});

test('go to the fix that waits with Next, and keep it open when its file is viewed', async ({
  page,
}) => {
  await openScene({ page, scene: 'diff-comment-fix-ready' });
  await page.getByRole('button', { name: 'Next', exact: true }).click();

  const comment = page.getByRole('article', { name: 'Comment from You' });
  await expect(comment.getByRole('button', { name: 'Apply' })).toBeVisible();
  await expect(comment).toBeFocused();
  await page
    .getByRole('region', { name: 'src/webhooks/applyWebhook.ts' })
    .getByRole('checkbox', { name: 'Viewed' })
    .check();
  await expect(comment.getByRole('button', { name: 'Apply' })).toBeVisible();
});

test('read the same edit in 212 files once, and mark them all with one press', async ({ page }) => {
  await openScene({ page, scene: 'changes-300-files-mixed' });
  await page.getByRole('tab', { name: '300 left' }).waitFor();
  const card = page.getByRole('region', { name: 'The same edit in 212 files' });
  await card.getByRole('checkbox', { name: 'Viewed, all 212' }).check();

  await expect(page.getByRole('tab', { name: '88 left' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Show the 212 files' })).toHaveCount(0);
});

test('fix a review comment, apply it and push the branch', async ({ page }) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page
    .getByRole('button', { name: /^Start fix/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Apply fix' }).first().click();

  const confirm = page.getByRole('dialog', { name: 'Replace the branch on origin?' });
  await confirm.getByRole('button', { name: 'Force push' }).click();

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
