import { expect } from '@playwright/test';
import { hoverRoomOf } from '../support/hoverRoomOf';
import { openScene } from '../support/openScene';
import { test } from '../support/test';

const WIDTHS = [1440, 760];
const SCENES = ['run-graph', 'run-agents-running', 'run-agents-forty'];
const ROOM_PX = 8;
const MOST_FACES = 3;

for (const scene of SCENES) {
  for (const width of WIDTHS) {
    test(`keep the words of a fold off its hover shape in ${scene} at ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await openScene({ page, scene });
      const folds = page.locator('[data-run-fold]');
      await expect(folds.first()).toBeVisible();

      for (const fold of await folds.all()) {
        const room = await hoverRoomOf({ control: fold });
        expect(room).toMatchObject({ isPainted: true, isCut: false });
        expect(room.left).toBeCloseTo(ROOM_PX, 0);
        expect(room.right).toBeCloseTo(ROOM_PX, 0);
        const faces = await fold.locator('[data-agent-node]').count();
        expect(faces).toBeGreaterThan(0);
        expect(faces).toBeLessThanOrEqual(MOST_FACES);
      }
    });
  }
}

test('keep the agents of a request on the right edge of the column, open and closed', async ({
  page,
}) => {
  await openScene({ page, scene: 'run-agents-running' });
  const entry = page.locator('[data-work-entry]').first();
  const fold = entry.locator('[data-run-fold]').first();
  const edge = await entry.evaluate((row) => row.getBoundingClientRect().right);

  const before = await hoverRoomOf({ control: fold });
  expect(before.contentRight).toBeCloseTo(edge, 0);
  await fold.click();
  const after = await hoverRoomOf({ control: fold });
  expect(after.contentRight).toBeCloseTo(edge, 0);
  expect(after.left).toBeCloseTo(before.left, 0);
});

test('keep the agents on the right edge of a request that made nothing', async ({ page }) => {
  await openScene({ page, scene: 'run-graph-old' });
  const entries = page.locator('[data-work-entry]:has([data-run-fold])');
  await expect(entries.first()).toBeVisible();
  const gaps = await entries.evaluateAll((rows) =>
    rows.map((row) => {
      const fold = row.querySelector('[data-run-fold]');
      return row.getBoundingClientRect().right - (fold?.getBoundingClientRect().right ?? 0);
    }),
  );
  expect(gaps.filter((gap) => Math.abs(gap) > 1)).toEqual([]);
});

test('give the chat link under a request the same room', async ({ page }) => {
  await openScene({ page, scene: 'run-agents-running' });
  const link = page.getByRole('button', { name: 'Read it in the chat' }).first();
  const room = await hoverRoomOf({ control: link });

  expect(room).toMatchObject({ isPainted: true, isCut: false });
  expect(room.left).toBeCloseTo(ROOM_PX, 0);
  expect(room.right).toBeCloseTo(ROOM_PX, 0);
});
