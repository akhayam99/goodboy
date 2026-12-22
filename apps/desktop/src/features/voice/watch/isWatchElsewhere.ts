import type { VoiceWatchRecord } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { currentWindowLabel } from '../../workspace/window';

type Params = {
  readonly state: AppStore;
  readonly watch: VoiceWatchRecord;
};

export const isWatchElsewhere = ({ state, watch }: Params): boolean => {
  const own = currentWindowLabel();
  return Object.entries(state.windowPresence).some(
    ([label, workspaceId]) => label !== own && workspaceId === watch.workspaceId,
  );
};
