import type { DiffCommentSide } from '@goodboy/types';

type Params = {
  readonly element: Element | null;
};

export type GutterSpot = {
  readonly side: DiffCommentSide;
  readonly line: number;
};

export const gutterSpotOf = ({ element }: Params): GutterSpot | null => {
  const [side, line] = (element?.getAttribute('data-gutter') ?? '').split(':');
  if (side !== 'old' && side !== 'new') {
    return null;
  }
  return { side, line: Number(line) };
};
