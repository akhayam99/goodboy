import type { InboxProvider, InboxRecord } from '../../inbox/types';
import { canTellProject } from './canTellProject';
import { isRecordOfProject } from './isRecordOfProject';
import type { TaskAsk, TaskScope } from './types';

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly provider: InboxProvider;
  readonly ask: TaskAsk;
  readonly scope: TaskScope;
};

export const recordsOfAskedProject = ({
  records,
  provider,
  ask,
  scope,
}: Params): ReadonlyArray<InboxRecord> => {
  const own = records.filter((record) =>
    isRecordOfProject({ record, stems: ask.project, projects: scope.allProjects }),
  );
  return own.length > 0 || canTellProject({ provider, ask, scope }) ? own : records;
};
