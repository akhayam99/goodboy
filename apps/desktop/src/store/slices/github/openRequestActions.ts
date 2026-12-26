import type { SliceDeps } from '../../slice-types';
import { createPrForSession } from './createPrForSession';
import { openBranchRequest } from './openBranchRequest';

export const createOpenRequestActions = ({ set, get }: SliceDeps) => ({
  createPrForSession: createPrForSession(set, get),
  openBranchRequest: openBranchRequest({ get }),
});
