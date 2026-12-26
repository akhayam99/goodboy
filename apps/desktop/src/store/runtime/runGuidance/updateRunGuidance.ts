import type { WorkspaceId } from '@goodboy/types';
import {
  getWorkspaceValue,
  insertWorkspaceValueIfAbsent,
  replaceWorkspaceValueIfUnchanged,
  type Database,
} from '@goodboy/db';
import { parseRunGuidance, type RunGuidanceSetting } from './parseRunGuidance';

type ChangeParams = {
  readonly agents: RunGuidanceSetting['agents'];
};

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly change: (params: ChangeParams) => RunGuidanceSetting['agents'];
};

const MAX_ATTEMPTS = 3;

export const updateRunGuidance = async ({ db, workspaceId, change }: Params): Promise<void> => {
  const key = 'run.guidance';
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const raw = await getWorkspaceValue({ db, workspaceId, key });
    const { agents } = parseRunGuidance({ raw });
    const next = change({ agents });
    if (next === agents) {
      return;
    }
    const value = JSON.stringify({ agents: next });
    const isWritten =
      raw === null
        ? await insertWorkspaceValueIfAbsent({ db, workspaceId, key, value })
        : await replaceWorkspaceValueIfUnchanged({ db, workspaceId, key, expected: raw, value });
    if (isWritten) {
      return;
    }
  }
  throw new Error('The guidance changed in another window. Start the run again.');
};
