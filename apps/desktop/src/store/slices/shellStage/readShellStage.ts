import { getWorkspaceValue, listLiveSessionIds } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { paneLeavesOf, paneRemove, type PaneNode } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { parseShellStage } from './parseShellStage';
import { SHELL_STAGE_KEY } from './shellStageKey';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export type StoredShellStage = {
  readonly raw: string | null;
  readonly tree: PaneNode | null;
  readonly goneCount: number;
};

export const readShellStage = async ({ workspaceId }: Params): Promise<StoredShellStage> => {
  const [raw, liveIds] = await Promise.all([
    getWorkspaceValue({ db: tauriDatabase, workspaceId, key: SHELL_STAGE_KEY }),
    listLiveSessionIds({ db: tauriDatabase, workspaceId }),
  ]);
  const live = new Set<string>(liveIds);
  const stored = parseShellStage({ raw });
  if (stored === null) {
    return { raw, tree: null, goneCount: 0 };
  }
  const gone = paneLeavesOf({ tree: stored }).filter((leaf) => !live.has(leaf.id));
  const pruned = gone.reduce<PaneNode | null>(
    (tree, leaf) => (tree === null ? null : paneRemove({ tree, id: leaf.id })),
    stored,
  );
  const tree = pruned !== null && paneLeavesOf({ tree: pruned }).length > 1 ? pruned : null;
  return { raw, tree, goneCount: gone.length };
};
