import type { SliceDeps } from '../../slice-types';
import { createBrowserLendSlice } from '../browser-lend';
import { loadVisits } from './loadVisits';

export const createBrowserVisitsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadBrowserVisits: loadVisits({ set, get }),
    ...createBrowserLendSlice({ set, get }),
  };
};

export { browserVisitsInitialState } from './state';
