import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

export type SetSessionStartDraftParams = {
  readonly sessionId: SessionId;
  readonly text: string;
};

type Deps = Pick<SliceDeps, 'set'>;

export const setSessionStartDraft = ({ set }: Deps) => {
  return ({ sessionId, text }: SetSessionStartDraftParams): void => {
    set((state) => {
      if (text.trim() === '') {
        if (state.sessionStartDrafts[sessionId] === undefined) {
          return {};
        }
        return {
          sessionStartDrafts: Object.fromEntries(
            Object.entries(state.sessionStartDrafts).filter(([id]) => id !== sessionId),
          ),
        };
      }
      if (state.sessionStartDrafts[sessionId] === text) {
        return {};
      }
      return { sessionStartDrafts: { ...state.sessionStartDrafts, [sessionId]: text } };
    });
  };
};
