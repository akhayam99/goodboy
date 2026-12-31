import type { SliceDeps } from '../../slice-types';
import { moveStart } from './moveStart';
import { returnStart } from './returnStart';
import { startWork } from './startWork';

export const createBrowserStartActions = ({ set, get }: SliceDeps) => ({
  startBrowserWork: startWork({ set, get }),
  moveBrowserStart: moveStart({ set, get }),
  returnBrowserStart: returnStart({ set, get }),
});
