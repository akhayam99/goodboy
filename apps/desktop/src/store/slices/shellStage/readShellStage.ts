import { getWorkspaceValue, listLiveSessionIds } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { type PaneNode } from '@goodboy/ui';
import { paneIsGridOf } from '@goodboy/ui/pane-grid';
import { tauriDatabase } from '../../../shared/lib/db';
import { parseShellStage } from './parseShellStage';
import { SHELL_STAGE_KEY } from './shellStageKey';
import { stageTreeWithoutGone } from './stageTreeWithoutGone';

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
  const { tree, goneCount } = stageTreeWithoutGone({ tree: stored, liveIds: live });
  return { raw, tree: paneIsGridOf({ tree }) ? tree : null, goneCount };
};
