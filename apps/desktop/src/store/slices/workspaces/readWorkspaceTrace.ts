import { listWorkspaceTrace, type WorkspaceTraceEntry } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number;
};

export const readWorkspaceTrace = ({
  workspaceId,
  sinceMs,
}: Params): Promise<ReadonlyArray<WorkspaceTraceEntry>> =>
  listWorkspaceTrace({ db: tauriDatabase, workspaceId, sinceMs });
