import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export const pressLikeMac = async ({ page }: Params): Promise<void> => {
  await page.addInitScript(() => {
    window.addEventListener('mousedown', (event) => {
      const pressed = event.target instanceof Element ? event.target.closest('button') : null;
      if (pressed === null || pressed.hasAttribute('tabindex') || event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      const around = pressed.parentElement?.closest<HTMLElement>('[tabindex]') ?? null;
      if (around !== null) {
        around.focus({ preventScroll: true });
        return;
      }
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
  });
};
