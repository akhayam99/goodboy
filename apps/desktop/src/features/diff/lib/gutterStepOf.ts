import type { DiffCommentSide } from '@goodboy/types';

type Params = {
  readonly from: HTMLElement;
  readonly delta: 1 | -1;
  readonly side: DiffCommentSide;
  readonly isSideFixed: boolean;
};

type RowParams = {
  readonly row: Element;
  readonly side: DiffCommentSide;
  readonly isSideFixed: boolean;
};

const buttonIn = ({ row, side, isSideFixed }: RowParams): HTMLElement | null => {
  const buttons = [...row.querySelectorAll<HTMLElement>('[data-gutter]')];
  const own =
    buttons.find((button) => (button.dataset.gutter ?? '').startsWith(`${side}:`)) ?? null;
  return own === null && !isSideFixed ? (buttons[0] ?? null) : own;
};

export const gutterStepOf = ({ from, delta, side, isSideFixed }: Params): HTMLElement | null => {
  let row = from.closest('[role="row"]');
  while (row !== null) {
    row = delta === 1 ? row.nextElementSibling : row.previousElementSibling;
    const next = row === null ? null : buttonIn({ row, side, isSideFixed });
    if (next !== null) {
      return next;
    }
  }
  return null;
};
