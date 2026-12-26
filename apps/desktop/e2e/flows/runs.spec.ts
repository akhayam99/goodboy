import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const SESSION = 'Retried webhooks post a second credit';

test('start a run from an issue and follow it to its first question', async ({ page }) => {
  await openScene({ page, scene: 'story-start', isPlayed: true });
  const main = page.getByRole('main').first();

  await main.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(main.getByRole('heading', { name: 'New session' })).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Goal' })).toHaveValue(/post(s)? the credit/);
  await main.getByRole('button', { name: 'Start', exact: true }).click();

  await expect(main.getByRole('heading', { name: SESSION, level: 1 })).toBeVisible();
  await expect(main.getByRole('radiogroup', { name: 'Pick one answer' })).toBeVisible();

  await main.getByRole('tab', { name: /^Runs/ }).click();
  await main
    .getByRole('button', { name: /Planner/ })
    .first()
    .click();
  await expect(main.getByRole('heading', { name: /Plan the fix for HBL-412/ })).toBeVisible();
});

test('answer a question with another option and get the plan', async ({ page }) => {
  await openScene({ page, scene: 'story-direction', isPlayed: true });
  const needsYou = page.getByRole('region', { name: 'Needs you' });

  await needsYou.getByRole('radio', { name: 'Reject it with a 409' }).click();
  await needsYou.getByRole('button', { name: 'Answer', exact: true }).click();

  await expect(page.getByRole('radiogroup', { name: 'Pick one answer' })).toHaveCount(0);
  await expect(needsYou.getByRole('button', { name: 'Review plan' })).toBeVisible();
});

test('read a plan, approve it and see the agents finish the work', async ({ page }) => {
  await openScene({ page, scene: 'story-plan', isPlayed: true });

  await page.getByRole('button', { name: 'Review plan' }).click();
  const plan = page.getByRole('region', { name: 'Idempotent webhook credits' });
  await expect(plan.getByText('Return the original credit for a repeat').first()).toBeVisible();
  await plan.getByRole('button', { name: 'Approve and start Build' }).click();

  const work = page.getByRole('list', { name: 'Delegations' }).last();
  await expect(work.getByRole('button', { name: /^Open Implementer.*Done$/ })).toBeVisible();
  await expect(work.getByRole('button', { name: /^Open Tester.*Done$/ })).toBeVisible();
});

test('allow the command an agent asks for', async ({ page }) => {
  await openScene({ page, scene: 'lead-permission-wait', isPlayed: true });
  const allow = page.getByRole('button', { name: 'Allow and continue' });

  await expect(page.getByText('pnpm test in ledger-core')).toBeVisible();
  await allow.click();
  await expect(allow).toHaveCount(0);
});
