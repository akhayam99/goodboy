import { paneRemoveTool, paneToolsOf, type PaneNode } from '@goodboy/ui';
import { stageTreeWithSolo } from '../../store/slices/shellStage/stageTreeWithSolo';

type Params = {
  readonly tree: PaneNode | null;
  readonly soloId: string | null;
  readonly staged: ReadonlyArray<string>;
};

type Seen = {
  readonly tree: PaneNode;
  readonly soloId: string | null;
  readonly staged: string;
  readonly view: PaneNode | null;
};

let seen: Seen | null = null;

export const stageTreeViewOf = ({ tree, soloId, staged }: Params): PaneNode | null => {
  if (tree === null) {
    return null;
  }
  const stagedId = staged.join('|');
  if (seen !== null && seen.tree === tree && seen.soloId === soloId && seen.staged === stagedId) {
    return seen.view;
  }
  const view = paneToolsOf({ tree })
    .filter((tool) => !staged.includes(tool.key))
    .reduce<PaneNode | null>(
      (current, tool) =>
        current === null ? null : paneRemoveTool({ tree: current, key: tool.key }),
      stageTreeWithSolo({ tree, soloId }),
    );
  seen = { tree, soloId, staged: stagedId, view };
  return view;
};
