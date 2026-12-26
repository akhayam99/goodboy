import { storedNoteDrafts } from '../../../features/capture/drafts/storedNoteDrafts';
import { currentWindowLabel } from '../../../features/workspace/window';
import type { SliceDeps } from '../../slice-types';
import type { SetNoteDraftParams } from './types';

export const setNoteDraft = ({ set }: Pick<SliceDeps, 'set'>) => {
  return ({ workspaceId, draft }: SetNoteDraftParams): void => {
    storedNoteDrafts.write({ workspaceId, windowLabel: currentWindowLabel(), draft });
    set((state) => {
      const { [workspaceId]: _dropped, ...rest } = state.noteDrafts;
      return { noteDrafts: draft === null ? rest : { ...rest, [workspaceId]: draft } };
    });
  };
};
