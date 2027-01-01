import { paneLeavesOf, paneToolsOf, type PaneNode } from '@goodboy/ui';
import { paneIsGridOf, paneIsPlaceId } from '@goodboy/ui/pane-grid';

type Params = {
  readonly tree: PaneNode | null;
};

const stageVersionOf = ({ tree }: Params): number => {
  if (paneLeavesOf({ tree }).some(({ id }) => paneIsPlaceId({ id }))) {
    return 3;
  }
  return paneToolsOf({ tree }).length > 0 ? 2 : 1;
};

export const serializeShellStage = ({ tree }: Params): string => {
  const saved = paneIsGridOf({ tree }) ? tree : null;
  return JSON.stringify({ v: stageVersionOf({ tree: saved }), tree: saved });
};
