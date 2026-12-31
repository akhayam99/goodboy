import type { SliceDeps } from '../../slice-types';
import { createBrowserLendSlice } from '../browser-lend';
import { createBrowserStepsSlice } from '../browser-steps';
import { loadVisits } from './loadVisits';

export const createBrowserVisitsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadBrowserVisits: loadVisits({ set, get }),
    ...createBrowserLendSlice({ set, get }),
    ...createBrowserStepsSlice({ set, get }),
  };
};

export { browserVisitsInitialState } from './state';
