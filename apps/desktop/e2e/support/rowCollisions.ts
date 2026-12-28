import type { Page } from '@playwright/test';

type Params = {
  readonly page: Page;
  readonly list: string;
};

export const rowCollisions = async ({ page, list }: Params): Promise<ReadonlyArray<string>> =>
  page.getByRole('list', { name: list, exact: true }).evaluate((grid) => {
    const slack = 1;

    const shownRightOf = (cell: Element): number => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      let right = cell.getBoundingClientRect().left;
      while (walker.nextNode() !== null) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        const text = range.getBoundingClientRect();
        let end = text.right;
        let isShown = text.width > 0;
        for (
          let box = walker.currentNode.parentElement;
          box !== null && box !== grid;
          box = box.parentElement
        ) {
          const style = getComputedStyle(box);
          const edge = box.getBoundingClientRect();
          if (style.position === 'absolute') {
            isShown = false;
          }
          if (style.overflowX !== 'visible') {
            end = Math.min(end, edge.right);
          }
          if (style.overflowY !== 'visible' && text.top >= edge.bottom - slack) {
            isShown = false;
          }
        }
        if (isShown) {
          right = Math.max(right, end);
        }
      }
      return right;
    };

    return [...grid.querySelectorAll('[data-branch-row]')].flatMap((row) => {
      const cells = [...row.querySelectorAll('[data-list-grid-cell], [data-list-grid-aside]')]
        .map((cell) => ({ cell, box: cell.getBoundingClientRect() }))
        .filter(({ cell, box }) => box.width > 0 && cell.textContent !== '')
        .sort((a, b) => a.box.left - b.box.left);
      return cells.flatMap(({ cell }, index) => {
        const next = cells[index + 1];
        const right = shownRightOf(cell);
        return next === undefined || right <= next.box.left + slack
          ? []
          : [`${cell.textContent} ends at ${right}, the next cell starts at ${next.box.left}`];
      });
    });
  });
