import type { SliceDeps } from '../../slice-types';
import { loadTaskFind } from './loadTaskFind';
import { loadTaskRead } from './loadTaskRead';

export const createTaskFindActions = ({ set, get }: SliceDeps) => ({
  loadTaskFind: loadTaskFind({ set, get }),
  loadTaskRead: loadTaskRead({ set, get }),
});
