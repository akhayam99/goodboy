import { expect } from '@playwright/test';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

test('move a model to another weight, turn it off and on again', async ({ page }) => {
  await openScene({ page, scene: 'providers' });
  const heavy = page.getByRole('region', { name: 'Heavy models' });
  const standard = page.getByRole('region', { name: 'Standard models' });

  await heavy.getByRole('listitem', { name: /^Opus 5\.6, Claude/ }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Move to Standard' }).click();
  const moved = standard.getByRole('listitem', { name: /^Opus 5\.6, Claude/ });
  await expect(moved).toContainText('moved');

  await moved.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: /^Turn off/ }).click();
  await expect(moved).toHaveCount(0);

  await page.getByRole('button', { name: /^Off/ }).last().click();
  await page.getByRole('button', { name: 'Turn on Opus 5.6' }).first().click();
  await expect(moved).toBeVisible();
});

test('change the rules of a workspace, one section at a time', async ({ page }) => {
  await openScene({ page, scene: 'workspace-page' });
  await page.getByRole('tab', { name: /^Rules/ }).click();
  const rail = page.getByRole('navigation', { name: 'Rules sections' });

  await rail.getByRole('button', { name: 'Initiative' }).click();
  await page.getByRole('combobox', { name: 'Merge' }).click();
  await page.getByRole('option', { name: 'When checks pass' }).click();
  await expect(page.getByRole('tablist', { name: 'Merge method' })).toBeVisible();

  await page.keyboard.press('Escape');
  await rail.getByRole('button', { name: 'Initiative' }).focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('combobox', { name: 'Name of a new branch' }).click();
  await page.getByRole('option', { name: 'Without the task id' }).click();
  await expect(page.getByLabel('Example of a branch name')).not.toContainText('412');
});

test('write the instructions once, for every agent', async ({ page }) => {
  await openScene({ page, scene: 'workspace-page' });
  await page.getByRole('tab', { name: /^Rules/ }).click();
  const rail = page.getByRole('navigation', { name: 'Rules sections' });
  await rail.getByRole('button', { name: 'Instructions' }).click();

  const text = page.getByRole('textbox', { name: 'Instructions' });
  await text.fill('Ask before touching a migration.');
  await page.keyboard.press('ControlOrMeta+Enter');
  await rail.getByRole('button', { name: 'Limits' }).click();
  await rail.getByRole('button', { name: 'Instructions' }).click();
  await expect(text).toHaveValue('Ask before touching a migration.');
});

test('make the level of one Lead the default, and take it back', async ({ page }) => {
  await openScene({ page, scene: 'story-run', isPlayed: true });
  const chip = page.getByRole('button', { name: /^Initiative level/ });

  await chip.click();
  await page.getByRole('button', { name: /Asks before risky steps/ }).click();
  await expect(chip).toHaveAccessibleName(/^Initiative level 2/);

  await chip.click();
  await page.getByRole('button', { name: 'Make level 2 the default in Harborline' }).click();
  await expect(page.getByText('The default in Harborline is now', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(
    page.getByRole('button', { name: 'Make level 2 the default in Harborline' }),
  ).toBeVisible();
});
