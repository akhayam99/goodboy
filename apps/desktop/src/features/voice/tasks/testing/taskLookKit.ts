import type { WorkspaceId } from '@goodboy/types';
import type { StoryStore } from '../../../../store/storyHarness';
import type { RawArgs } from '../../../commands/rawArgs';
import type { InboxProvider, InboxRecord } from '../../../inbox/types';
import { handleTableOf } from '../../tools/handleTableOf';
import type { TaskOpened } from '../../tools/look/untrusted/lookTask';
import type { TasksRead } from '../../tools/look/untrusted/lookTasks';
import { runLookTool } from '../../tools/runLookTool';
import { warmLooks } from '../../tools/warmLooks';

type Params = {
  readonly store: StoryStore;
  readonly workspaceId: WorkspaceId;
  readonly now: number;
};

type HoldParams = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly providers?: ReadonlyArray<InboxProvider>;
};

type RunParams = {
  readonly tool: string;
  readonly args: RawArgs;
};

const isRead = (data: unknown): data is TasksRead & TaskOpened =>
  typeof data === 'object' && data !== null && 'concluded' in data;

export const taskLookKit = ({ store, workspaceId, now }: Params) => {
  const handles = handleTableOf();
  const run = async ({ tool, args }: RunParams): Promise<TasksRead & TaskOpened> => {
    await warmLooks({ looks: [{ tool, args }], state: store.getState(), workspaceId, handles });
    const read = runLookTool({ tool, args, state: store.getState(), handles, workspaceId, now });
    if (!read.isOk) {
      throw new Error(read.reason);
    }
    if (!isRead(read.data)) {
      throw new Error(`${tool} gave no read`);
    }
    return read.data;
  };
  return {
    handles,
    hold: ({ records, providers = [] }: HoldParams): void => {
      const held = new Set([...providers, ...records.map(({ provider }) => provider)]);
      store.setState({
        currentWorkspaceId: workspaceId,
        trackerSources: {
          [workspaceId]: Object.fromEntries(
            [...held].map((provider) => [
              provider,
              {
                fetchedAt: now,
                records: records.filter((record) => record.provider === provider),
              },
            ]),
          ),
        },
      });
    },
    tasks: (args: RawArgs): Promise<TasksRead> => run({ tool: 'look.tasks', args }),
    task: (handle: string): Promise<TaskOpened> =>
      run({ tool: 'look.task', args: { task: { handle } } }),
  };
};
