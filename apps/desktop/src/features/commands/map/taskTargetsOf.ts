import type { SessionExternalTask } from '@goodboy/types';
import { taskKeyOf } from '../../actions/kinds/task';
import type { TaskActionTarget } from '../../actions/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
};

export type TaskTargetEntry = {
  readonly key: string;
  readonly row: SessionExternalTask;
  readonly target: TaskActionTarget;
};

export const taskTargetsOf = ({ state }: Params): ReadonlyArray<TaskTargetEntry> =>
  Object.values(state.sessionExternalTasks).flatMap((rows) =>
    (rows ?? []).map((row): TaskTargetEntry => {
      const target: TaskActionTarget = {
        kind: 'task',
        sessionId: row.sessionId,
        provider: row.provider,
        externalId: row.externalId,
        projectId: row.projectId ?? null,
        branch: row.scope === 'branch' ? (row.branch ?? null) : null,
      };
      return { key: taskKeyOf(target), row, target };
    }),
  );
