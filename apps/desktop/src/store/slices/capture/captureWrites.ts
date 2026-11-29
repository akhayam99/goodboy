import type { WorkspaceId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

type WorkspaceKeyParams = {
  readonly workspaceId: WorkspaceId;
};

export const captureWrites = {
  loads: createLatestOnly(),
  entriesKey: ({ workspaceId }: WorkspaceKeyParams) => `capture-entries:${workspaceId}`,
};
