import { insertWorkspaceValueIfAbsent, replaceWorkspaceValueIfUnchanged } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { type PaneNode } from '@goodboy/ui';
import { paneIsGridOf } from '@goodboy/ui/pane-grid';
import { tauriDatabase } from '../../../shared/lib/db';
import { readShellStage } from './readShellStage';
import { serializeShellStage } from './serializeShellStage';
import { SHELL_STAGE_KEY } from './shellStageKey';

export type StageChangeParams = {
  readonly tree: PaneNode | null;
};

export type StageChange = (params: StageChangeParams) => PaneNode | null | undefined;

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly change: StageChange;
};

export type StageSettled = {
  readonly tree: PaneNode | null;
  readonly before: PaneNode | null;
  readonly isChanged: boolean;
};

type Attempt =
  { readonly kind: 'settled'; readonly settled: StageSettled } | { readonly kind: 'lost' };

const MAX_ATTEMPTS = 2;

const tryChange = async ({ workspaceId, change }: Params): Promise<Attempt> => {
  const { raw, tree: before } = await readShellStage({ workspaceId });
  const changed = change({ tree: before });
  if (changed === undefined) {
    return { kind: 'settled', settled: { tree: before, before, isChanged: false } };
  }
  const next = paneIsGridOf({ tree: changed }) ? changed : null;
  const key = SHELL_STAGE_KEY;
  const value = serializeShellStage({ tree: next });
  const db = tauriDatabase;
  const isWritten =
    raw === null
      ? await insertWorkspaceValueIfAbsent({ db, workspaceId, key, value })
      : await replaceWorkspaceValueIfUnchanged({ db, workspaceId, key, expected: raw, value });
  if (!isWritten) {
    return { kind: 'lost' };
  }
  return { kind: 'settled', settled: { tree: next, before, isChanged: true } };
};

export const changeShellStage = async ({
  workspaceId,
  change,
}: Params): Promise<StageSettled | null> => {
  for (let tries = 0; tries < MAX_ATTEMPTS; tries += 1) {
    const result = await tryChange({ workspaceId, change });
    if (result.kind === 'settled') {
      return result.settled;
    }
  }
  return null;
};
