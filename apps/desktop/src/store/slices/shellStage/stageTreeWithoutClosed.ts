import { paneRemoveTool, paneToolsOf, type PaneNode } from '@goodboy/ui';
import { paneIsGridOf } from '@goodboy/ui/pane-grid';

type Params = {
  readonly tree: PaneNode | null;
  readonly shownKeys: ReadonlyArray<string>;
};

export const stageTreeWithoutClosed = ({ tree, shownKeys }: Params): PaneNode | null => {
  const closed = paneToolsOf({ tree }).filter((tool) => !shownKeys.includes(tool.key));
  if (closed.length === 0) {
    return tree;
  }
  const left = closed.reduce<PaneNode | null>(
    (current, tool) => (current === null ? null : paneRemoveTool({ tree: current, key: tool.key })),
    tree,
  );
  return paneIsGridOf({ tree: left }) ? left : null;
};
