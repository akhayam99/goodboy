import { myTasksAnswerOf } from '../../../../../../features/commands/answers/myTasksAnswerOf';
import { adaptLinearIssues } from '../../../../../../features/inbox/adapters/linear';
import { useAppStore } from '../../../../../../store';
import type { VoiceAnswerShape } from './voiceAnswerShape';

type Params = {
  readonly now: number;
};

type TaskParams = {
  readonly id: string;
  readonly identifier: string;
  readonly title: string;
  readonly hoursAgo: number;
};

const HOUR = 3_600_000;

const TASKS: ReadonlyArray<TaskParams> = [
  { id: 'lin-42', identifier: 'NW-42', title: 'New appointments card', hoursAgo: 1 },
  { id: 'lin-43', identifier: 'NW-43', title: 'Export payouts to Cascadia', hoursAgo: 5 },
  { id: 'lin-46', identifier: 'NW-46', title: 'Retry the Harborline webhook', hoursAgo: 26 },
];

export const trackerShapeOf = ({ now }: Params): VoiceAnswerShape => {
  const state = useAppStore.getState();
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId !== null) {
    state.noteTrackerFetch({
      workspaceId,
      provider: 'linear',
      fetchedAt: now,
      records: adaptLinearIssues({
        groups: [
          {
            key: 'started',
            label: 'In progress',
            rows: TASKS.map((task) => ({
              issue: {
                id: task.id,
                identifier: task.identifier,
                title: task.title,
                description: null,
                url: `https://example.com/northwind/issue/${task.identifier}`,
                state: { name: 'In Progress', type: 'started' },
                team: { key: 'NW' },
                assignee: { name: 'Robin Hale' },
                updatedAt: new Date(now - task.hoursAgo * HOUR).toISOString(),
              },
              sessionId: null,
            })),
          },
        ],
      }),
    });
  }
  return {
    said: 'quali sono i miei task aperti',
    commandId: 'ask.myTasks',
    describe: 'Your open tasks',
    answer: myTasksAnswerOf({ state: useAppStore.getState(), now }),
  };
};
