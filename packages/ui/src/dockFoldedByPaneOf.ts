import type { DockGhostFold } from './dockGhostOf';

type Params = {
  readonly folded: ReadonlyArray<DockGhostFold>;
};

export const dockFoldedByPaneOf = ({ folded }: Params): Record<string, ReadonlyArray<string>> => {
  const byPane: Record<string, string[]> = {};
  folded.forEach((fold) => {
    byPane[fold.into] = [...(byPane[fold.into] ?? []), fold.key];
  });
  return byPane;
};
