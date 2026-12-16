import type { AppStore } from '../../../../store/store';
import { taskTargetsOf } from '../../map/taskTargetsOf';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const taskEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  taskTargetsOf({ state }).map(({ key, row, target }): IndexEntry => ({
    value: key,
    label: row.identifier,
    secondary: [row.title],
    detail: target.branch,
    sessionId: target.sessionId,
    projectId: target.projectId,
    activityAt: activityOf({ iso: row.createdAt }),
  }));
