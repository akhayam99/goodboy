import { withoutElsewhere } from './withoutElsewhere';
import type { SliceDeps } from '../../slice-types';
import type { TabIdParams } from './types';

export const unmarkElsewhere = ({ set }: SliceDeps) => {
  return ({ tabId }: TabIdParams): void => {
    set((state) => {
      const next = withoutElsewhere({ tabs: state.browserElsewhereTabs, tabId });
      return next === state.browserElsewhereTabs ? state : { browserElsewhereTabs: next };
    });
  };
};
