import type { WorkspaceId } from '@goodboy/types';
import type { PaneNode } from '@goodboy/ui';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly tree: PaneNode | null;
  readonly notice?: string;
};

export const storeShellStage = ({ set, workspaceId, tree, notice }: Params): void =>
  set((state) => {
    const { [workspaceId]: removed, ...rest } = state.shellStage;
    void removed;
    return {
      shellStage: tree === null ? rest : { ...rest, [workspaceId]: tree },
      ...(notice === undefined
        ? {}
        : { shellStageNotice: { ...state.shellStageNotice, [workspaceId]: notice } }),
    };
  });
