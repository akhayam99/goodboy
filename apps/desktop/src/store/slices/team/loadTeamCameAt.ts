import { teamCameAt } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import type { SliceDeps } from '../../slice-types';

export const loadTeamCameAt =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  async (): Promise<void> => {
    const cameAt = await teamCameAt({ db: tauriDatabase });
    set({ teamCameAt: cameAt });
  };
