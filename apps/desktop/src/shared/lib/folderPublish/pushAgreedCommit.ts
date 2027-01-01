import type { PublishOutcome } from '@goodboy/types';
import { invokeCommand } from '../invokeCommand';
import type { LookedAt } from './publishPlan';

type Params = {
  readonly projectPath: string;
  readonly commit: string;
  readonly lookedAt: ReadonlyArray<LookedAt>;
  readonly workspaceId: string;
  readonly projectId: string;
};

export type PushOutcome = PublishOutcome | { readonly kind: 'changed' };

export const pushAgreedCommit = ({
  projectPath,
  commit,
  lookedAt,
  workspaceId,
  projectId,
}: Params): Promise<PushOutcome> =>
  invokeCommand<PushOutcome>('project_publish_main', {
    projectPath,
    commit,
    lookedAt,
    workspaceId,
    projectId,
  });
