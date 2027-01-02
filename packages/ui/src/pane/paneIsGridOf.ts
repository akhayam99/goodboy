import { paneLeavesOf } from './paneLeavesOf';
import { paneToolsOf } from './paneToolsOf';
import type { PaneNode } from './paneTree';

type Params = {
  readonly tree: PaneNode | null;
};

export const paneIsGridOf = ({ tree }: Params): boolean => {
  const views = paneLeavesOf({ tree }).length;
  return views > 0 && views + paneToolsOf({ tree }).length > 1;
};
