import type { SliceDeps } from '../../slice-types';
import { applyEvent } from './applyEvent';
import { dismissLend } from './dismissLend';
import { lendTab } from './lendTab';
import { loadLends } from './loadLends';
import { takeBackTab } from './takeBackTab';

export const createBrowserLendSlice = ({ set, get }: SliceDeps) => {
  return {
    loadBrowserLends: loadLends({ set, get }),
    applyBrowserLendEvent: applyEvent({ set, get }),
    lendBrowserTab: lendTab({ set, get }),
    takeBackBrowserTab: takeBackTab({ set, get }),
    dismissBrowserLend: dismissLend({ set, get }),
  };
};

export { browserLendsInitialState } from './state';
