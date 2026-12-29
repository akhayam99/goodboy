import type { ModelOutcomeRow } from '@goodboy/db/model-outcomes';
import type { WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sinceMs: number | null;
};

export const readModelOutcomes = async ({
  workspaceId,
  sinceMs,
}: Params): Promise<ReadonlyArray<ModelOutcomeRow>> => {
  const { getModelOutcomes } = await import('@goodboy/db/model-outcomes');
  return getModelOutcomes({ db: tauriDatabase, workspaceId, sinceMs });
};
