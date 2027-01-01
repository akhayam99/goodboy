import type { PublishOutcome } from '@goodboy/types';
import { invokeCommand } from '../invokeCommand';

type Params = {
  readonly projectPath: string;
  readonly commit: string;
  readonly workspaceId: string;
  readonly projectId: string;
};

export type PushOutcome = PublishOutcome | { readonly kind: 'changed' };

export const pushAgreedCommit = ({
  projectPath,
  commit,
  workspaceId,
  projectId,
}: Params): Promise<PushOutcome> =>
  invokeCommand<PushOutcome>('project_publish_main', {
    projectPath,
    commit,
    workspaceId,
    projectId,
  });
