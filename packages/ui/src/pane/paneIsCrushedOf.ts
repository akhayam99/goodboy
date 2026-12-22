import { PANE_LIMITS } from './paneLimits';
import { paneFitOf } from './paneFitOf';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
  readonly width: number;
  readonly height: number;
  readonly wasCrushed: boolean;
};

export const paneIsCrushedOf = ({ tree, width, height, wasCrushed }: Params): boolean => {
  if (tree === null || width <= 0 || height <= 0) {
    return false;
  }
  const margin = wasCrushed ? PANE_LIMITS.fitHysteresisPx : 0;
  const fit = paneFitOf({ tree, width: width - margin, height: height - margin });
  return fit === 'narrow' || fit === 'short';
};
