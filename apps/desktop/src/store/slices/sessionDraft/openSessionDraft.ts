import { SESSION_DRAFT_PLACE } from '../navigation/place';
import type { GetFn } from './types';

export const openSessionDraft = (get: GetFn) => {
  return (): void => {
    const { currentWorkspaceId, navigate } = get();
    if (currentWorkspaceId === null) {
      return;
    }
    navigate({ to: SESSION_DRAFT_PLACE });
  };
};
