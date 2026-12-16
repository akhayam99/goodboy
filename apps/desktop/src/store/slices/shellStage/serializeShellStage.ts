import { paneLeavesOf, paneToolsOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
};

export const serializeShellStage = ({ tree }: Params): string => {
  const isStage = tree !== null && paneLeavesOf({ tree }).length > 1;
  const hasGuests = isStage && paneToolsOf({ tree }).length > 0;
  return JSON.stringify({
    v: hasGuests ? 2 : 1,
    tree: isStage ? tree : null,
  });
};
