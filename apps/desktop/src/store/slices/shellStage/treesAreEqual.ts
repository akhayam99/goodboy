import type { PaneNode } from '@goodboy/ui';

type Params = {
  readonly first: PaneNode | null;
  readonly second: PaneNode | null;
};

export const treesAreEqual = ({ first, second }: Params): boolean =>
  JSON.stringify(first) === JSON.stringify(second);
