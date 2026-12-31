import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createBrowserStepsSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't follow the browser",
    load: async () => (await import('./browserStepActions')).createBrowserStepActions({ set, get }),
  });
  return {
    loadBrowserSteps: later((actions) => actions.loadBrowserSteps),
    noteBrowserStep: later((actions) => actions.noteBrowserStep),
    noteBrowserOpened: later((actions) => actions.noteBrowserOpened),
  };
};
