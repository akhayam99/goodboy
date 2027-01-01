import type { SliceDeps } from '../../slice-types';
import { moveToBootstrap, resumeBootstrapMove } from './moveToBootstrap';

export const createBootstrapMoveActions = ({ set, get }: SliceDeps) => ({
  moveToBootstrap: moveToBootstrap(set, get),
  resumeBootstrapMove: resumeBootstrapMove(set, get),
});
