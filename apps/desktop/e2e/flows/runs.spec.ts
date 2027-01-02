import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { pressReady } from '../support/pressReady';
import { test } from '../support/test';

const SESSION = 'Retried webhooks post a second credit';
const QUESTION = 'What should a repeated webhook return?';
const READY_QUESTION = '[data-question-turn][data-armed]';
const PLAN_LINE = 'Write it in the credit transaction';

test('start a run from an issue and follow it to its first question', async ({ page }) => {
  await openScene({ page, scene: 'story-start', isPlayed: true });
  const main = page.getByRole('main').first();

  await pressReady({ control: main.getByRole('button', { name: 'Start', exact: true }) });
  await expect(main.getByRole('heading', { name: 'New session' })).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Goal' })).toHaveValue(/post(s)? the credit/);
  await expect(main.locator('[data-detail-card]')).toHaveCount(0);
  await pressReady({ control: main.getByRole('button', { name: 'Start', exact: true }) });

  await expect(main.getByRole('heading', { name: SESSION, level: 1 })).toBeVisible();
  await expect(main.getByRole('article', { name: QUESTION })).toBeVisible();

  await main.getByRole('button', { name: /Scout/ }).first().click();
  await expect(
    main.getByRole('heading', { name: 'Find where the second credit comes from' }),
  ).toBeVisible();
});

test('answer a question with another option and get the plan', async ({ page }) => {
  await openScene({ page, scene: 'story-run', isPlayed: true });
  const question = page.getByRole('article', { name: QUESTION });

  await expect(page.locator(READY_QUESTION)).toBeVisible();
  await pressReady({ control: question.getByRole('button', { name: /Reject it with a 409/ }) });

  await expect(question).toHaveCount(0);
  const plan = page.getByRole('group', { name: 'Approve the plan?' });
  await expect(plan.getByText('Test one event that arrives three times')).toBeVisible();
});

test('read a plan, approve it and see the agents finish the work', async ({ page }) => {
  await openScene({ page, scene: 'story-run', isPlayed: true });
  await expect(page.locator(READY_QUESTION)).toBeVisible();
  await pressReady({
    control: page
      .getByRole('article', { name: QUESTION })
      .getByRole('button', { name: /Return the original credit/ }),
  });
  const card = page.getByRole('group', { name: 'Approve the plan?' });

  await pressReady({ control: card.getByRole('button', { name: 'Read the plan' }) });
  await expect(
    page.getByRole('region', { name: 'Credit every event once' }).getByText(PLAN_LINE).first(),
  ).toBeVisible();
  await pressReady({ control: card.getByRole('button', { name: /^Approve and build/ }) });

  await expect(page.getByText('Each credit keeps its event id, under a unique key.')).toBeVisible();
  await expect(
    page.getByText('Three retries, and two at once: one credit each time.'),
  ).toBeVisible();
  await expect(page.getByRole('group', { name: 'Open the pull request?' })).toBeVisible();
});

test('allow the command an agent asks for', async ({ page }) => {
  await openScene({ page, scene: 'lead-permission-wait', isPlayed: true });
  const allow = page.getByRole('button', { name: 'Allow and continue' });

  await expect(page.getByText('pnpm test in ledger-core', { exact: true })).toBeVisible();
  await pressReady({ control: allow });
  await expect(allow).toHaveCount(0);
});
