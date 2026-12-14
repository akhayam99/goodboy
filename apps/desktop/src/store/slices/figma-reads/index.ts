import type { SliceDeps } from '../../slice-types';
import { clearFigmaRead } from './clearFigmaRead';
import { readFigmaFrame } from './readFigmaFrame';

export { figmaReadsInitialState } from './state';

export const createFigmaReadsSlice = ({ set, get }: SliceDeps) => {
  return {
    readFigmaFrame: readFigmaFrame({ set, get }),
    clearFigmaRead: clearFigmaRead({ set, get }),
  };
};
