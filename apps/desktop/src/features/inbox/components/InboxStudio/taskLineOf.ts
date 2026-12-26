import type { WorkspaceId } from '@goodboy/types';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { sourceFailureOf } from '../../sourceFailureOf';
import type { InboxProvider } from '../../types';
import type { TaskLine } from './taskLine';

type Params = {
  readonly provider: InboxProvider;
  readonly workspaceId: WorkspaceId;
  readonly message: string;
  readonly onRetry: () => void;
};

export const taskLineOf = ({ provider, workspaceId, message, onRetry }: Params): TaskLine => {
  const failure = sourceFailureOf({ name: integrationLabel({ provider }), message });
  return {
    key: `failure:${provider}`,
    failure,
    ...(failure.isRefused && { door: { workspaceId, tool: provider } }),
    onAction: onRetry,
  };
};
