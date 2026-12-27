import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
  readonly name: string;
  readonly forMs: number;
};

export const placesOf = async ({ page, name, forMs }: Params): Promise<ReadonlyArray<number>> =>
  page.evaluate(
    ({ name: wanted, forMs: length }) =>
      new Promise<ReadonlyArray<number>>((resolve) => {
        const tops: Array<number> = [];
        let since: number | null = null;
        const look = (): void => {
          const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Goodboy app"]');
          const button = [...(frame?.contentDocument?.querySelectorAll('button') ?? [])].find(
            (each) => each.textContent.includes(wanted) && each.getBoundingClientRect().height > 0,
          );
          if (button !== undefined) {
            since ??= performance.now();
            tops.push(Math.round(button.getBoundingClientRect().top));
          }
          if (since !== null && performance.now() - since > length) {
            resolve(tops);
            return;
          }
          requestAnimationFrame(() => setTimeout(look, 0));
        };
        look();
      }),
    { name, forMs },
  );
