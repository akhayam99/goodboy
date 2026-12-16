import { paneRemoveTool, paneToolsOf, type PaneNode } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
  readonly staged: ReadonlyArray<string>;
};

type Seen = {
  readonly tree: PaneNode;
  readonly staged: string;
  readonly view: PaneNode | null;
};

let seen: Seen | null = null;

export const stageTreeViewOf = ({ tree, staged }: Params): PaneNode | null => {
  if (tree === null) {
    return null;
  }
  const stale = paneToolsOf({ tree }).filter((tool) => !staged.includes(tool.key));
  if (stale.length === 0) {
    return tree;
  }
  const stagedId = staged.join('|');
  if (seen !== null && seen.tree === tree && seen.staged === stagedId) {
    return seen.view;
  }
  const view = stale.reduce<PaneNode | null>(
    (current, tool) => (current === null ? null : paneRemoveTool({ tree: current, key: tool.key })),
    tree,
  );
  seen = { tree, staged: stagedId, view };
  return view;
};
