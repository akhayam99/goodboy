import type { ProjectId, SessionExternalTask } from '@goodboy/types';
import { CLOSING_KEYWORDS } from './closingKeywords';
import { isTaskOnBranch } from './isTaskOnBranch';

export type ClosingIssueReference = Readonly<{
  number: number;
  identifier: string;
  title: string;
  url: string;
  line: string;
}>;

type Params = {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
  readonly body: string;
};

export const closingIssueReferences = ({
  tasks,
  projectId,
  branch,
  body,
}: Params): ReadonlyArray<ClosingIssueReference> => {
  const byNumber = new Map<number, ClosingIssueReference>();
  for (const task of tasks) {
    if (task.provider !== 'github' || task.relation === 'part-of') {
      continue;
    }
    if (!isTaskOnBranch({ task, projectId, branch })) {
      continue;
    }
    const raw = task.externalId.trim();
    const number = Number.parseInt(raw, 10);
    if (!Number.isSafeInteger(number) || number <= 0 || String(number) !== raw) {
      continue;
    }
    if (byNumber.has(number)) {
      continue;
    }
    const alreadyClosing = new RegExp(`\\b(?:${CLOSING_KEYWORDS})\\s+#${number}\\b`, 'i').test(
      body,
    );
    if (alreadyClosing) {
      continue;
    }
    byNumber.set(number, {
      number,
      identifier: task.identifier,
      title: task.title,
      url: task.url,
      line: `Closes #${number}`,
    });
  }
  return [...byNumber.values()].sort((a, b) => a.number - b.number);
};
