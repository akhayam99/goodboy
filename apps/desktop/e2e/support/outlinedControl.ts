import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export type OutlinedControl = {
  readonly name: string;
  readonly isEnabled: boolean;
  readonly isCovered: boolean;
  readonly isFocused: boolean;
  readonly x: number;
  readonly y: number;
};

export const outlinedControl = async ({ page }: Params): Promise<OutlinedControl | null> =>
  page.evaluate(async () => {
    await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted, 0)));
    const CONTROL =
      'button, a[href], input, textarea, [role="button"], [role="option"], [role="tab"]';
    const ring = document.querySelector('[data-testid="demo-coach-mark"] > *');
    const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Goodboy app"]');
    const inner = frame?.contentDocument ?? null;
    if (ring === null || frame === null || inner === null) {
      return null;
    }
    const outline = ring.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    const scale = box.width / frame.offsetWidth;
    const x = outline.x + outline.width / 2;
    const y = outline.y + outline.height / 2;
    const hit = inner.elementFromPoint((x - box.x) / scale, (y - box.y) / scale);
    const control = hit?.closest(CONTROL) ?? null;
    const label = control?.getAttribute('aria-label') ?? control?.textContent ?? '';
    return {
      name: label.replaceAll(/\s+/g, ' ').trim().slice(0, 80),
      isEnabled:
        control !== null &&
        !control.matches(':disabled') &&
        control.getAttribute('aria-disabled') !== 'true',
      isCovered: control === null || document.elementFromPoint(x, y) !== frame,
      isFocused: control !== null && inner.activeElement === control,
      x: Math.round(x),
      y: Math.round(y),
    };
  });
