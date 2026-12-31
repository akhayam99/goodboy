import { taskAnswers } from '../../../../../../features/tracker-create/testing/taskAnswers';
import { WORKSPACE_ID } from '../../BoardScene';
import { seedReaderTasks } from '../task-create/seedReaderTasks';
import type { TeamSceneVariant } from './teamSceneTypes';

type Params = {
  readonly variant: TeamSceneVariant;
};

type AnswerParams = Params & {
  readonly command: string;
};

const LINK = 'https://harborline.slack.com/archives/C-PAYMENTS/p1798471800000100';
const LONG_LINK = 'https://harborline.slack.com/archives/C-LONG/p1798039800000100';

const TASK_VARIANTS: ReadonlySet<TeamSceneVariant> = new Set([
  'task',
  'task-long',
  'task-no-link',
  'task-made',
  'task-share',
  'ask-task',
  'bug-task',
  'bug-session',
  'ask-linked',
]);

const linkOf = ({ variant }: Params): string => (variant === 'task-long' ? LONG_LINK : LINK);

const ANSWERS: Readonly<Record<string, () => unknown>> = taskAnswers;

export const teamTaskAnswerOf = ({ variant, command }: AnswerParams): unknown => {
  if (!TASK_VARIANTS.has(variant)) {
    return null;
  }
  if (command !== 'slack_get_permalink') {
    return ANSWERS[command]?.() ?? null;
  }
  return variant === 'task-no-link'
    ? Promise.reject(new Error('Slack did not answer'))
    : linkOf({ variant });
};

export const seedTeamTasks = ({ variant }: Params): void => {
  if (!TASK_VARIANTS.has(variant)) {
    return;
  }
  seedReaderTasks({
    workspaceId: WORKSPACE_ID,
    source: { kind: 'slack', permalink: linkOf({ variant }) },
    hasManyHosts: variant === 'task-long',
  });
};
