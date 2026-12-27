import { expect, type Locator, type Page } from '@playwright/test';
import { chatTopsOf } from '../support/chatTopsOf';
import { openScene } from '../support/openScene';
import { pressReady } from '../support/pressReady';
import { test } from '../support/test';

const WATCHED_MS = 2_000;
const STILL_FRAMES = 20;
const SAME_PLACE_PX = 2;
const END_PX = 2;
const FAR_FROM_END_PX = 100;
const FAR_DOWN_PX = 5_000;

const SHORT_VIEW = { width: 1440, height: 480 };

type PageParams = {
  readonly page: Page;
};

type ChatParams = {
  readonly chat: Locator;
};

const chatOf = ({ page }: PageParams): Locator =>
  page.locator('[data-scroll-viewport]', { has: page.locator('[data-scroll-content]') });

const toEndOf = ({ chat }: ChatParams): Promise<number> =>
  chat.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);

test.describe('a jump up from the end of a chat', () => {
  test.use({ viewport: SHORT_VIEW });

  test('lands on the row and stays there', async ({ page }) => {
    await openScene({ page, scene: 'story-run', isPlayed: true });
    await expect(page.locator('[data-question-turn][data-armed]')).toBeVisible();
    const searchOrRun = page.getByRole('button', { name: /^Search or run/ });
    const isControl = /Ctrl/.test((await searchOrRun.getAttribute('aria-label')) ?? '');
    const chat = chatOf({ page });

    await page.keyboard.press(isControl ? 'Control+f' : 'Meta+f');
    await page.getByRole('textbox', { name: 'Find in view' }).fill('credit');
    await expect(page.getByText('1 of 2', { exact: true })).toBeVisible();
    await chat.hover();
    await page.mouse.wheel(0, FAR_DOWN_PX);
    await expect.poll(() => toEndOf({ chat })).toBeLessThanOrEqual(END_PX);

    await pressReady({ control: page.getByRole('button', { name: 'Next match' }) });
    const tops = await chatTopsOf({ page, forMs: WATCHED_MS });
    await expect(page.getByText('2 of 2', { exact: true })).toBeVisible();

    const seen = tops.join(' ');
    const still = tops.slice(-STILL_FRAMES);
    expect(Math.max(...still) - Math.min(...still), seen).toBeLessThanOrEqual(SAME_PLACE_PX);
    expect(await toEndOf({ chat }), seen).toBeGreaterThan(FAR_FROM_END_PX);
    await expect(page.getByRole('button', { name: /Return the original credit/ })).toBeInViewport({
      ratio: 1,
    });
  });

  test('brings back the question of the pill', async ({ page }) => {
    await openScene({ page, scene: 'story-run', isPlayed: true });
    await expect(page.locator('[data-question-turn][data-armed]')).toBeVisible();
    const chat = chatOf({ page });
    await chatTopsOf({ page, forMs: WATCHED_MS, isGrowing: true });
    await expect.poll(() => toEndOf({ chat })).toBeLessThanOrEqual(END_PX);

    await pressReady({ control: page.getByRole('button', { name: 'A question waits for you' }) });
    const tops = await chatTopsOf({ page, forMs: WATCHED_MS });

    const seen = tops.join(' ');
    const still = tops.slice(-STILL_FRAMES);
    expect(Math.max(...still) - Math.min(...still), seen).toBeLessThanOrEqual(SAME_PLACE_PX);
    expect(await toEndOf({ chat }), seen).toBeGreaterThan(FAR_FROM_END_PX);
    await expect(page.getByRole('button', { name: /Reject it with a 409/ })).toBeInViewport({
      ratio: 1,
    });
  });
});
