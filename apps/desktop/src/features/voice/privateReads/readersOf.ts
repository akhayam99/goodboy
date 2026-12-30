import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { mailReaderModelsOf } from '../../mail/work/mailReaderModelsOf';

type Params = {
  readonly state: Parameters<typeof mailReaderModelsOf>[0]['state'];
  readonly workspaceId: WorkspaceId | null;
};

export const readersOf = ({ state, workspaceId }: Params): ReadonlyArray<ProviderId> =>
  workspaceId === null
    ? []
    : mailReaderModelsOf({ state, workspaceId }).map(({ providerId }) => providerId);
