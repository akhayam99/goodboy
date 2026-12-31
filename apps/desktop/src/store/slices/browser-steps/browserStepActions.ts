import type { SliceDeps } from '../../slice-types';
import { loadSteps } from './loadSteps';
import { noteOpened } from './noteOpened';
import { noteStep } from './noteStep';

export const createBrowserStepActions = ({ set, get }: SliceDeps) => ({
  loadBrowserSteps: loadSteps({ set, get }),
  noteBrowserStep: noteStep({ set, get }),
  noteBrowserOpened: noteOpened({ set, get }),
});
