import type { Page } from '@playwright/test';

export type SeenPlace = Readonly<{
  top: number;
  afterMs: number;
}>;

type Params = {
  readonly page: Page;
  readonly name: string;
  readonly forMs: number;
};

export const placesOf = async ({ page, name, forMs }: Params): Promise<ReadonlyArray<SeenPlace>> =>
  page.evaluate(
    ({ name: wanted, forMs: length }) =>
      new Promise<ReadonlyArray<SeenPlace>>((resolve) => {
        const places: Array<SeenPlace> = [];
        let since: number | null = null;
        let wasGone = false;
        const app = document.querySelector<HTMLIFrameElement>(
          'iframe[title="Goodboy app"]',
        )?.contentDocument;
        const note = (): void => {
          const button = [...(app?.querySelectorAll('button') ?? [])].find(
            (each) => each.textContent.includes(wanted) && each.getBoundingClientRect().height > 0,
          );
          wasGone ||= button === undefined;
          if (wasGone && button !== undefined) {
            since ??= performance.now();
            places.push({
              top: Math.round(button.getBoundingClientRect().top),
              afterMs: Math.round(performance.now() - since),
            });
          }
        };
        const changes = new MutationObserver(() => queueMicrotask(note));
        if (app != null) {
          changes.observe(app, { childList: true, characterData: true, subtree: true });
        }
        const look = (): void => {
          note();
          if (since !== null && performance.now() - since > length) {
            changes.disconnect();
            resolve(places);
            return;
          }
          requestAnimationFrame(() => setTimeout(look, 0));
        };
        look();
      }),
    { name, forMs },
  );
