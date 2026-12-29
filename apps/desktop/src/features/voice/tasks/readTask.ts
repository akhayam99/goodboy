import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { InboxRecord } from '../../inbox/types';
import { taskCommentsOf } from './taskCommentsOf';
import { taskScopeOf } from './taskScopeOf';
import { taskStackOf } from './taskStackOf';
import { trackerFailureOf } from './trackerFailureOf';
import type { TaskRead } from './types';
import { withDeadline } from './withDeadline';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly record: InboxRecord;
};

export const readTask = async ({ state, workspaceId, record }: Params): Promise<TaskRead> => {
  const scope = taskScopeOf({ state, workspaceId, project: [] });
  try {
    if (record.payload.provider === 'sentry') {
      const stack = await withDeadline({
        read: taskStackOf({ workspaceId, issueId: record.payload.issue.id }),
      });
      return { comments: [], stack, failure: null };
    }
    const comments = await withDeadline({ read: taskCommentsOf({ scope, record }) });
    return { comments, stack: [], failure: null };
  } catch (error) {
    return {
      comments: [],
      stack: [],
      failure: trackerFailureOf({ error }),
    };
  }
};
