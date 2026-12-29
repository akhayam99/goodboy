import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export const coveredNames = ({ page }: Params): Promise<ReadonlyArray<string>> =>
  page.evaluate(async () => {
    const rows = Array.from(
      document.querySelectorAll<HTMLElement>(
        '[data-shell-rail] [data-session-row]:not([data-row-slot])',
      ),
    );
    await Promise.all(
      rows.flatMap((row) => row.getAnimations().map((animation) => animation.finished)),
    );
    const lift = document.querySelector('[data-row-lift] > *')?.getBoundingClientRect();
    const over = Array.from(
      document.querySelectorAll('[data-drop-mark], [data-drop-chip], [data-row-lift-word]'),
    ).map((element) => element.getBoundingClientRect());
    return rows.flatMap((row) => {
      const name = row.firstElementChild?.getBoundingClientRect();
      if (name === undefined) {
        return [];
      }
      const isMarked = over.some(
        (box) =>
          box.left < name.right &&
          box.right > name.left &&
          box.top < name.bottom &&
          box.bottom > name.top,
      );
      const middle = (name.top + name.bottom) / 2;
      const isUnderLift = lift !== undefined && lift.top < middle && lift.bottom > middle;
      return isMarked || isUnderLift ? [row.textContent ?? ''] : [];
    });
  });
