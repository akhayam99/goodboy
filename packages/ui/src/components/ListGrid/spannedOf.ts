import type { ReactNode } from 'react';
import { isFilledCell } from './isFilledCell';
import type { ListGridColumn } from './listGridTemplate';

type VisibleCell = {
  readonly cell: ReactNode;
  readonly column: ListGridColumn | undefined;
  readonly index: number;
};

type Params = {
  readonly visible: ReadonlyArray<VisibleCell>;
};

export const spannedOf = ({ visible }: Params): ReadonlyArray<VisibleCell & { span: number }> => {
  const spanned: Array<VisibleCell & { span: number }> = [];
  let position = 0;
  while (position < visible.length) {
    const current = visible[position];
    if (current === undefined) {
      break;
    }
    let span = 1;
    if (current.column?.canSpanEmpty === true) {
      while (
        position + span < visible.length &&
        !isFilledCell({ cell: visible[position + span]?.cell }) &&
        visible[position + span]?.column?.canSpanEmpty !== true
      ) {
        span += 1;
      }
    }
    spanned.push({ ...current, span });
    position += span;
  }
  return spanned;
};
