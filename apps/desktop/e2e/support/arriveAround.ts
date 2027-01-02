import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
  readonly name: string;
  readonly side: 'above' | 'below';
  readonly heightPx: number;
};

export const arriveAround = async ({
  page,
  name,
  side,
  heightPx,
}: Params): Promise<ReadonlyArray<number>> =>
  page.evaluate(
    async ({ name: wanted, side: where, heightPx: height }) => {
      const app = document.querySelector<HTMLIFrameElement>(
        'iframe[title="Goodboy app"]',
      )?.contentDocument;
      const button = [...(app?.querySelectorAll('button') ?? [])].find((each) =>
        each.textContent.includes(wanted),
      );
      const content = app?.querySelector('[data-scroll-content]');
      const tail = app?.querySelector('[data-chat-tail]');
      if (app == null || button === undefined || content == null || tail == null) {
        throw new Error('the chat is not on the page');
      }
      const tops: Array<number> = [];
      const note = (): void => {
        tops.push(Math.round(button.getBoundingClientRect().top));
      };
      const settle = async (): Promise<void> => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        });
        note();
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        note();
      };
      note();
      const late = app.createElement(where === 'below' ? 'div' : 'li');
      late.style.height = `${height}px`;
      if (where === 'below') {
        tail.append(late);
      }
      if (where === 'above') {
        content.prepend(late);
      }
      await settle();
      late.remove();
      await settle();
      return tops;
    },
    { name, side, heightPx },
  );
