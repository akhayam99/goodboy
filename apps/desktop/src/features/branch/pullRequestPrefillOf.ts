import type { BranchCommit, ProjectId, SessionExternalTask } from '@goodboy/types';
import { isTaskOnBranch } from '../integrations/github/isTaskOnBranch';

export type PullRequestPrefill = {
  readonly title: string;
  readonly body: string;
};

type Params = {
  readonly commits: ReadonlyArray<Pick<BranchCommit, 'subject' | 'timestamp'>>;
  readonly tasks: ReadonlyArray<
    Pick<
      SessionExternalTask,
      'provider' | 'identifier' | 'title' | 'branch' | 'relation' | 'projectId' | 'scope'
    >
  >;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
};

type Task = Params['tasks'][number];

type TaskParams = {
  readonly task: Task;
  readonly projectId: ProjectId | null;
  readonly branch: string | null;
};

const isClosedByBranch = ({ task, projectId, branch }: TaskParams): boolean => {
  if (task.relation === 'part-of' || task.provider === 'slack') {
    return false;
  }
  return isTaskOnBranch({ task, projectId, branch });
};

type TitleParams = {
  readonly subjects: ReadonlyArray<string>;
  readonly issue: Task | null;
};

const titleOf = ({ subjects, issue }: TitleParams): string => {
  const first = subjects[0] ?? null;
  if (subjects.length === 1 && first !== null) {
    return first;
  }
  if (issue === null) {
    return first ?? '';
  }
  return `${issue.identifier}: ${first ?? issue.title}`;
};

const AUTOSQUASH_PREFIX = /^(fixup|squash|amend)! /;

export const pullRequestPrefillOf = ({
  commits,
  tasks,
  projectId,
  branch,
}: Params): PullRequestPrefill => {
  const subjects = [...commits]
    .sort((left, right) => left.timestamp - right.timestamp)
    .map((commit) => commit.subject.trim())
    .filter((subject) => subject.length > 0 && !AUTOSQUASH_PREFIX.test(subject))
    .filter((subject, index, all) => all.indexOf(subject) === index);
  const issues = tasks.filter((task) => isClosedByBranch({ task, projectId, branch }));
  const title = titleOf({ subjects, issue: issues[0] ?? null });
  const listed = subjects.slice(1).map((subject) => `- ${subject}`);
  const closes = issues
    .filter((task) => task.provider === 'linear')
    .map((task) => `Closes ${task.identifier}`);
  const blocks = [listed, closes].filter((lines) => lines.length > 0);
  return {
    title,
    body: blocks.map((lines) => lines.join('\n')).join('\n\n'),
  };
};
