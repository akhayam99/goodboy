import { paneLeavesOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
};

export const serializeShellStage = ({ tree }: Params): string =>
  JSON.stringify({
    v: 1,
    tree: tree !== null && paneLeavesOf({ tree }).length > 1 ? tree : null,
  });
