import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sentence: string;
};

export const noteStageRefusal = ({ workspaceId, sentence }: Params): void => {
  useAppStore.setState((state) => ({
    shellStageNotice: { ...state.shellStageNotice, [workspaceId]: sentence },
  }));
};
