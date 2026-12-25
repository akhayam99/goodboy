import type { BackgroundAttempt } from '@goodboy/core/providers';
import type { ProviderId, SessionId, TaskModelPreference, WorkspaceId } from '@goodboy/types';
import type { GetFn } from '../../slice-types';

export type HelperPoolParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId | null;
  readonly workspaceId?: WorkspaceId | null;
  readonly avoid?: () => ReadonlyArray<ProviderId>;
};

export type HelperChainParams = HelperPoolParams & {
  readonly first: TaskModelPreference;
  readonly attempts: ReadonlyArray<BackgroundAttempt>;
};
