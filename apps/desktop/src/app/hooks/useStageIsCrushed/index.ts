import { useState } from 'react';
import { paneIsCrushedOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
  readonly width: number;
  readonly height: number;
};

export const useStageIsCrushed = ({ tree, width, height }: Params): boolean => {
  const [wasCrushed, setWasCrushed] = useState(false);
  const isCrushed = paneIsCrushedOf({ tree, width, height, wasCrushed });
  if (isCrushed !== wasCrushed) {
    setWasCrushed(isCrushed);
  }
  return isCrushed;
};
