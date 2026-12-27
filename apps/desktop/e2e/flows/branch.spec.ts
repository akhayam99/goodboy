import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { pressReady } from '../support/pressReady';
import { test } from '../support/test';

const COMMENT = 'Name the account in the assertion message.';

const STORY_COMMENT = 'Say which event failed before this rethrows.';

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

test('go to the fix that waits with the key N, and keep it open when its file is viewed', async ({
  page,
}) => {
  await openScene({ page, scene: 'diff-comment-fix-ready' });
  await page.getByRole('region', { name: 'src/webhooks/applyWebhook.ts' }).waitFor();
  await page.keyboard.press('n');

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

test('ask for a change on a line, apply the fix, push it, merge when checks pass and clean up', async ({
  page,
}) => {
  await openScene({ page, scene: 'story-review', isPlayed: true });
  await page.getByRole('button', { name: 'Comment on new line 29' }).first().click();
  await expect(page.getByRole('textbox', { name: /^Comment on/ })).toHaveValue(STORY_COMMENT);
  await page.getByRole('button', { name: 'Fix now' }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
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
  await page.getByRole('tab', { name: /left$/ }).waitFor();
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
  await pressReady({ control: line.getByRole('button', { name: 'Undo' }) });

  const comment = page.getByRole('article', { name: 'Comment from You', exact: true });
  await expect(comment.getByRole('button', { name: 'Apply' })).toBeVisible();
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
