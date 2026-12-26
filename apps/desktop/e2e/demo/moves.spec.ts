import { expect } from '@playwright/test';
import { demoSteps } from '../support/demoSteps';
import { openDemo } from '../support/openDemo';
import { stepControl } from '../support/stepControl';
import { stepsOfGroup } from '../support/stepsOfGroup';
import { test } from '../support/test';
import { walkDemo } from '../support/walkDemo';

test.describe('a visitor who does not go straight on', () => {
  test('goes Back to the group before, plays it again and goes on', async ({ page }) => {
    const [first, second, third] = stepsOfGroup({ steps: demoSteps() });
    await openDemo({ page });
    await walkDemo({ page, steps: [...first, ...second] });
    await stepControl({ page, step: third[0] });

    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(second[0].groupTitle);
    await walkDemo({ page, steps: second });
    await stepControl({ page, step: third[0] });
  });

  test('refreshes in the middle of a group and starts that group again', async ({ page }) => {
    const [first, second] = stepsOfGroup({ steps: demoSteps() });
    await openDemo({ page });
    await walkDemo({ page, steps: first.slice(0, -1) });

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(first[0].groupTitle);
    await walkDemo({ page, steps: first });
    await stepControl({ page, step: second[0] });
  });

  test('refreshes between two groups and goes on from the open one', async ({ page }) => {
    const [first, second, third] = stepsOfGroup({ steps: demoSteps() });
    await openDemo({ page });
    await walkDemo({ page, steps: [...first, ...second] });
    await stepControl({ page, step: third[0] });

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(third[0].groupTitle);
    await walkDemo({ page, steps: third });
  });

  test('changes the theme half way and goes on', async ({ page }) => {
    const [first, second] = stepsOfGroup({ steps: demoSteps() });
    const app = page.frameLocator('iframe[title="Goodboy app"]').locator('html');
    await openDemo({ page });
    await walkDemo({ page, steps: first.slice(0, 1) });

    await page.getByRole('banner').getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(app).toHaveCSS('color-scheme', 'light');
    await walkDemo({ page, steps: first.slice(1) });
    await stepControl({ page, step: second[0] });
    await expect(app).toHaveCSS('color-scheme', 'light');
  });
});
