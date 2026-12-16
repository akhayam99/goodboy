import type { SliceDeps } from '../../slice-types';
import { closeHelp } from './closeHelp';
import { toggleHelp } from './toggleHelp';

export const createHelpSlice = ({ set }: SliceDeps) => ({
  toggleHelp: toggleHelp({ set }),
  closeHelp: closeHelp({ set }),
});
export { helpInitialState } from './state';
