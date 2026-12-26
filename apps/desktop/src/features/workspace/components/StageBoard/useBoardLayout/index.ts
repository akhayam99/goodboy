import { useMemo } from 'react';
import { useElementWidth } from '../../../../../shared/hooks/useElementWidth';
import { boardLayoutOf, type BoardLayout } from '../boardLayoutOf';
import { rootRemPx } from '../rootRemPx';

const WIDTH_BEFORE_MEASURE = Number.POSITIVE_INFINITY;

type BoardFrame = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly layout: BoardLayout;
};

export const useBoardLayout = (): BoardFrame => {
  const frame = useElementWidth();
  const remPx = useMemo(() => rootRemPx(), []);
  return {
    ref: frame.ref,
    layout: boardLayoutOf({ width: frame.width ?? WIDTH_BEFORE_MEASURE, remPx }),
  };
};
