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
    "The comment is saved, but the fix didn't start. In the app, an agent starts on it at once.",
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

test('restore a file, commit it from the page and take the commit back', async ({ page }) => {
  await openScene({ page, scene: 'changes-folder-writes' });
  const lock = page.getByRole('region', { name: 'pnpm-lock.yaml' });
  await page.getByRole('treeitem', { name: /Generated/ }).click();
  await page.getByRole('treeitem', { name: /pnpm-lock/ }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Restore from main' }).click();

  await expect(page.getByText('pnpm-lock.yaml is back to main')).toBeVisible();
  await expect(lock).toHaveCount(0);
  await page.getByRole('button', { name: 'Commit 1 file' }).click();

  const panel = page.getByRole('region', { name: 'Commit' });
  await expect(panel.getByRole('checkbox', { name: /pnpm-lock.yaml/ })).toBeChecked();
  await expect(panel.getByRole('textbox', { name: 'Commit message' })).toHaveValue(
    'Restore pnpm-lock.yaml from main',
  );
  await panel.getByRole('button', { name: 'Commit', exact: true }).click();

  await expect(page.getByText('Committed 1 file')).toBeVisible();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Commit 1 file' })).toHaveCount(0);
  await page
    .getByRole('status')
    .filter({ hasText: 'Committed 1 file' })
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(page.getByRole('button', { name: 'Commit 1 file' })).toBeVisible();
});

test('restore a file and bring its text back with Undo', async ({ page }) => {
  await openScene({ page, scene: 'changes-folder-writes' });
  const lock = page.getByRole('region', { name: 'pnpm-lock.yaml' });
  await page.getByRole('treeitem', { name: /Generated/ }).click();
  await page.getByRole('treeitem', { name: /pnpm-lock/ }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Restore from main' }).click();
  await expect(lock).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(lock).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Commit 1 file' })).toHaveCount(0);
});

test('keep the message and see why when a hook refuses the commit', async ({ page }) => {
  await openScene({ page, scene: 'changes-commit-refused' });
  const panel = page.getByRole('region', { name: 'Commit' });
  await page.getByRole('button', { name: 'Next', exact: true }).waitFor();
  await panel.getByRole('textbox', { name: 'Commit message' }).fill('Put the lock file back');
  await page.keyboard.press('ControlOrMeta+Enter');

  await expect(panel.getByRole('alert')).toContainText('Nothing was committed');
  await expect(panel.getByRole('textbox', { name: 'Commit message' })).toHaveValue(
    'Put the lock file back',
  );
  await expect(panel.getByRole('button', { name: 'Fix with an agent' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('take an applied fix back from its line', async ({ page }) => {
  await openScene({ page, scene: 'diff-comment-applied' });
  const line = page.getByRole('article', { name: /^Comment from You, applied/ });
  await line.scrollIntoViewIfNeeded();
  await expect(line).toContainText('Applied, not committed');
  await line.getByRole('button', { name: 'Undo' }).click();

  const comment = page.getByRole('article', { name: 'Comment from You', exact: true });
  await expect(comment.getByRole('button', { name: 'Apply' })).toBeVisible();
});
