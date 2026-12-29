import { teamCameAt } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';

export const loadTeamCameAt =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  async (): Promise<void> =>
    set({ teamCameAt: await teamCameAt({ db: tauriDatabase }) });
