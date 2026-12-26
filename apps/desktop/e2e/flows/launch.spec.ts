import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('go from the first launch to a running task with a mouse', async ({ page }) => {
  await openScene({ page, scene: 'onboarding&agents=several' });
  const setup = page.getByRole('dialog', { name: 'Goodboy setup' });

  await expect(setup.getByText('Three agents are ready. Who works first?')).toBeVisible();
  await expect(setup.getByRole('radio')).toHaveCount(0);
  await setup.getByRole('button', { name: /^Codex/ }).click();
  await expect(setup.getByText('Codex is ready')).toBeVisible();
  await setup.getByRole('button', { name: /^Use Harborline/ }).click();
  await expect(setup.getByText('Harborline is your workspace')).toBeVisible();
  await setup.getByRole('radio', { name: /Explain how payments-api works/ }).click();
  await expect(setup.getByText('Codex only reads. It changes nothing.')).toBeVisible();
  await setup.getByRole('button', { name: /^Start/ }).click();

  await expect(setup).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Message to the agent' })).toBeVisible();
});

test('go through the first launch with the keyboard only', async ({ page }) => {
  await openScene({ page, scene: 'onboarding' });
  const setup = page.getByRole('dialog', { name: 'Goodboy setup' });

  await expect(setup.getByRole('button', { name: /^Use Harborline/ })).toBeVisible();
  await setup.getByRole('radio', { name: /Harborline/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(setup.getByRole('radio', { name: /Acme web/ })).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(setup.getByText('Harborline is your workspace')).toBeVisible();
  await setup.getByRole('textbox', { name: 'Your task' }).focus();
  await page.keyboard.type('Retry failed payouts with backoff');
  await page.keyboard.press('Enter');

  await expect(setup).toHaveCount(0);
});

test('a Mac with no agent and no code still has one next thing to press', async ({ page }) => {
  await openScene({ page, scene: 'onboarding&agents=none&code=nothing' });
  const setup = page.getByRole('dialog', { name: 'Goodboy setup' });

  await expect(setup.getByText('Which of these accounts do you have?')).toBeVisible();
  await setup.getByRole('button', { name: /^Codex/ }).click();
  await expect(setup.getByText('Set up Codex')).toBeVisible();
  await expect(setup.getByText(/^curl .*chatgpt\.com/)).toBeVisible();
  await setup.getByRole('button', { name: 'Install Codex' }).click();
  await expect(setup.getByText('Codex is ready')).toBeVisible();

  await expect(setup.getByText('Where is your code?')).toBeVisible();
  await setup.getByRole('button', { name: /^Choose a folder/ }).click();
  await setup.getByRole('button', { name: /^Use Harborline/ }).click();
  await expect(setup.getByText('Harborline is your workspace')).toBeVisible();
});

test('the empty Board asks for the first task and an empty Tasks for a tool', async ({ page }) => {
  await openScene({ page, scene: 'board-states&mode=empty' });
  await expect(page.getByRole('heading', { name: 'What should get done first?' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Your task' })).toBeVisible();

  await openScene({ page, scene: 'inbox-states&v=none' });
  await expect(page.getByRole('heading', { name: 'Where do your tasks live?' })).toBeVisible();
});
