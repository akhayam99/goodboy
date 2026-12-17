import type { PaneNode } from '@goodboy/ui';

export type StageSplitLayout =
  | 'side'
  | 'stacked'
  | 'three'
  | 'drag'
  | 'center'
  | 'makeRoom'
  | 'noRoom'
  | 'narrow'
  | 'close'
  | 'guestBetween'
  | 'guestFoot';

export const STAGE_SIBLING_IDS = [
  'mock-run-sibling-refunds',
  'mock-run-sibling-rate-limit',
] as const;

type LeafParams = {
  readonly id: string;
};

const leaf = ({ id }: LeafParams): PaneNode => ({ kind: 'leaf', id });

type TreeParams = {
  readonly layout: StageSplitLayout;
  readonly firstId: string;
};

export const treeOfLayout = ({ layout, firstId }: TreeParams): PaneNode | null => {
  const [second, third] = STAGE_SIBLING_IDS;
  const first = leaf({ id: firstId });
  if (layout === 'close') {
    return null;
  }
  if (layout === 'stacked') {
    return {
      kind: 'split',
      axis: 'column',
      weights: [0.5, 0.5],
      children: [first, leaf({ id: second })],
    };
  }
  if (layout === 'three') {
    return {
      kind: 'split',
      axis: 'row',
      weights: [1 / 3, 1 / 3, 1 / 3],
      children: [first, leaf({ id: second }), leaf({ id: third })],
    };
  }
  return {
    kind: 'split',
    axis: 'row',
    weights: [0.5, 0.5],
    children: [first, leaf({ id: second })],
  };
};
