import type { ProjectId, SessionExternalTask } from '@goodboy/types';
import { isPrivateSlackTask } from '../slack/isPrivateSlackTask';
import { isTaskOnBranch } from './isTaskOnBranch';

type Params = {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
  readonly body: string;
};

export const partOfReferences = ({
  tasks,
  projectId,
  branch,
  body,
}: Params): ReadonlyArray<string> => {
  const lines: Array<string> = [];
  for (const task of tasks) {
    if (isPrivateSlackTask({ task }) || !isTaskOnBranch({ task, projectId, branch })) {
      continue;
    }
    const identifier = task.identifier.trim();
    if (identifier === '') {
      continue;
    }
    const line = `Part of ${identifier}`;
    if (lines.includes(line) || body.includes(identifier)) {
      continue;
    }
    lines.push(line);
  }
  return lines;
};
