import type { WorkspaceId } from '@goodboy/types';
import { createSerialQueue } from '../../store/runtime/state-writes/serialQueue';
import { teamReader } from './teamReader';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string | null;
};

const queue = createSerialQueue();

export const openTeamThread = ({ workspaceId, channelId, threadTs }: Params): Promise<void> =>
  queue.run({
    key: 'thread',
    task: async () => {
      try {
        await teamReader.openThread({ workspaceId, channelId, threadTs });
      } catch (error: unknown) {
        console.warn('opening a Slack thread failed', error);
      }
    },
  });
