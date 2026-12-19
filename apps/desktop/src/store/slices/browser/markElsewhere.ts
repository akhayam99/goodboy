import type { SliceDeps } from '../../slice-types';
import type { TabIdParams } from './types';

export const markElsewhere = ({ set }: SliceDeps) => {
  return ({ tabId }: TabIdParams): void => {
    set((state) => ({ browserElsewhereTabs: { ...state.browserElsewhereTabs, [tabId]: true } }));
  };
};
