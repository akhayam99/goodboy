import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_SESSION_DRAFT } from './state';
import { storedSessionDraftText } from './storedSessionDraftText';
import type { SliceDeps } from '../../slice-types';

export type ResetSessionDraftParams = {
  readonly workspaceId: WorkspaceId;
};

export const resetSessionDraft = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId }: ResetSessionDraftParams): void => {
    storedSessionDraftText.forget({ workspaceId });
    set((state) => {
      const current = state.sessionDrafts[workspaceId];
      if (current === undefined) {
        return {};
      }
      return {
        sessionDrafts: {
          ...state.sessionDrafts,
          [workspaceId]: { ...EMPTY_SESSION_DRAFT, projectIds: current.projectIds },
        },
      };
    });
  };
};
