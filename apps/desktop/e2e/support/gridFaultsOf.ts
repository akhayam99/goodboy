import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
};

export const gridFaultsOf = ({ page }: Params): Promise<ReadonlyArray<string>> =>
  page.evaluate(() => {
    const SLACK_PX = 3;
    const faults: Array<string> = [];
    const isShown = (element: Element): boolean => element.checkVisibility();
    const all = (selector: string): ReadonlyArray<HTMLElement> =>
      [...document.querySelectorAll<HTMLElement>(selector)].filter(isShown);
    const nameOf = (element: HTMLElement): string =>
      element.dataset.paneCell ?? element.dataset.paneGuest ?? '';

    const tools = all('[data-pane-guest], [data-dock-pane], [data-dock-bottom-pane]').map(
      (element) =>
        element.dataset.paneGuest ??
        element.dataset.dockPane ??
        element.dataset.dockBottomPane ??
        '',
    );
    const twice = tools.filter((key, index) => tools.indexOf(key) !== index);
    if (twice.length > 0) {
      faults.push(`drawn twice: ${twice.join(', ')}`);
    }

    if (all('[data-drawer-main] h1').length === 0 && tools.length === 0) {
      faults.push('the page is empty');
    }

    const root = all('[data-stage-surfaces]')[0];
    const cells = all('[data-pane-cell], [data-pane-guest]');
    if (root !== undefined && cells.length > 0) {
      const room = root.getBoundingClientRect();
      const names = all('[data-stage-strip]')[0]?.getBoundingClientRect().height ?? 0;
      const boxes = cells.map((cell) => ({
        name: nameOf(cell),
        box: cell.getBoundingClientRect(),
      }));
      const area = boxes.reduce((sum, { box }) => sum + box.width * box.height, 0);
      const wanted = room.width * (room.height - names);
      if (area < wanted * 0.95 || area > wanted * 1.01) {
        const sizes = boxes.map(
          ({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`,
        );
        faults.push(`cells fill ${Math.round((area / wanted) * 100)}%: ${sizes.join(', ')}`);
      }
      boxes.forEach((first, index) =>
        boxes.slice(index + 1).forEach((second) => {
          const isOver =
            first.box.left < second.box.right - SLACK_PX &&
            second.box.left < first.box.right - SLACK_PX &&
            first.box.top < second.box.bottom - SLACK_PX &&
            second.box.top < first.box.bottom - SLACK_PX;
          if (isOver) {
            faults.push(`${first.name} lies over ${second.name}`);
          }
        }),
      );
    }

    const HOME = '[data-pane-cell], [data-pane-guest], [data-dock-pane], [data-dock-bottom-pane]';
    const rings = all('[data-pane-focused], [data-panel-focused]');
    if (rings.length > 1) {
      faults.push(`${rings.length} outlines`);
    }
    const typing = document.activeElement?.closest(HOME) ?? null;
    const isTyping = document.activeElement?.matches('input, textarea, [contenteditable]') === true;
    const ringed = rings[0]?.closest(HOME) ?? null;
    if (isTyping && typing !== null && ringed !== null && ringed !== typing) {
      faults.push('the keyboard is not where the outline is');
    }
    return faults;
  });
