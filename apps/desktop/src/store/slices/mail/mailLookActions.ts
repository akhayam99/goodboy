import type { SliceDeps } from '../../slice-types';
import { loadMailLook } from './loadMailLook';

export const createMailLookActions = ({ set, get }: SliceDeps) => ({
  loadMailLook: loadMailLook({ set, get }),
});
