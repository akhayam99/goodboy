import type { SliceDeps } from '../../slice-types';
import type { AskMailDraftParams } from './types';

export const askMailDraft = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, rowHash, goal }: AskMailDraftParams): void =>
    set((state) => ({
      mailAsks: {
        ...state.mailAsks,
        [workspaceId]: { rowHash, goal, askedAt: Date.now() },
      },
    }));
};
