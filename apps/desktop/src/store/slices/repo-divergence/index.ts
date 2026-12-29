import type { SliceDeps } from '../../slice-types';
import { checkRepoDivergence } from './checkRepoDivergence';
import { followRepoPull } from './followRepoPull';
import { pullRepoBases } from './pullRepoBases';
import type { RepoDivergenceSlice } from './types';

export const createRepoDivergenceSlice = ({ set, get }: SliceDeps): RepoDivergenceSlice => ({
  checkRepoDivergence: checkRepoDivergence(set, get),
  pullRepoBases: pullRepoBases(set, get),
  followRepoPull: followRepoPull({ set, get }),
});
