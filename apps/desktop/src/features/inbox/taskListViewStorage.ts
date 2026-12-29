import type { WorkspaceId } from '@goodboy/types';
import { STORAGE_PREFIXES, persistedPref } from '../../shared/lib/storage-keys';
import { TASK_GROUP_BYS, type TaskGroupBy } from './taskGroups';

export type TaskScope = 'for-me' | 'all';

export type TaskListView = {
  readonly scope: TaskScope;
  readonly groupBy: TaskGroupBy;
};

type StoredTaskListView = {
  readonly scope: TaskScope;
  readonly groupBy: Exclude<TaskGroupBy, 'people'>;
  readonly isByPeople?: true;
};

const DEFAULT_STORED_VIEW: StoredTaskListView = {
  scope: 'all',
  groupBy: 'source',
  isByPeople: true,
};

type Params = {
  readonly workspaceId: WorkspaceId;
};

type WriteParams = Params & {
  readonly view: TaskListView;
};

const isTaskScope = (value: unknown): value is TaskScope => value === 'for-me' || value === 'all';

const isTaskGroupBy = (value: unknown): value is TaskGroupBy =>
  typeof value === 'string' && TASK_GROUP_BYS.some((candidate) => candidate === value);

const taskListViewPref = ({ workspaceId }: Params) =>
  persistedPref<StoredTaskListView>({
    key: `${STORAGE_PREFIXES.taskListView}${workspaceId}`,
    fallback: DEFAULT_STORED_VIEW,
    parse: (raw) => {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return undefined;
      }
      const scope: unknown = Reflect.get(parsed, 'scope');
      const groupBy: unknown = Reflect.get(parsed, 'groupBy');
      if (!isTaskScope(scope) || !isTaskGroupBy(groupBy) || groupBy === 'people') {
        return undefined;
      }
      return Reflect.get(parsed, 'isByPeople') === true
        ? { scope, groupBy, isByPeople: true }
        : { scope, groupBy };
    },
  });

export const readTaskListView = ({ workspaceId }: Params): TaskListView => {
  const { scope, groupBy, isByPeople } = taskListViewPref({ workspaceId }).read();
  return { scope, groupBy: isByPeople === true ? 'people' : groupBy };
};

export const writeTaskListView = ({ workspaceId, view }: WriteParams): void => {
  const { scope, groupBy } = view;
  taskListViewPref({ workspaceId }).write(
    groupBy === 'people' ? { scope, groupBy: 'source', isByPeople: true } : { scope, groupBy },
  );
};
