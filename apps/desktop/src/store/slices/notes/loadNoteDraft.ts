import { storedNoteDrafts } from '../../../features/capture/drafts/storedNoteDrafts';
import { currentWindowLabel, openWindowLabels } from '../../../features/workspace/window';
import type { SliceDeps } from '../../slice-types';
import type { NoteDraftParams } from './types';

export const loadNoteDraft = ({ get }: SliceDeps) => {
  return async ({ workspaceId }: NoteDraftParams): Promise<void> => {
    const hasDraft = (): boolean => get().noteDrafts[workspaceId] !== undefined;
    if (hasDraft()) {
      return;
    }
    const own = storedNoteDrafts.read({ workspaceId, windowLabel: currentWindowLabel() });
    if (own !== null) {
      get().setNoteDraft({ workspaceId, draft: own });
      return;
    }
    const others = storedNoteDrafts.windows({ workspaceId });
    if (others.length === 0) {
      return;
    }
    const open = await openWindowLabels();
    const left = others
      .filter((windowLabel) => !open.includes(windowLabel))
      .flatMap((windowLabel) => {
        const draft = storedNoteDrafts.read({ workspaceId, windowLabel });
        return draft === null ? [] : [{ windowLabel, draft }];
      })
      .sort((one, two) => two.draft.savedAt - one.draft.savedAt)[0];
    if (left === undefined || hasDraft()) {
      return;
    }
    get().setNoteDraft({ workspaceId, draft: left.draft });
    storedNoteDrafts.write({ workspaceId, windowLabel: left.windowLabel, draft: null });
  };
};
