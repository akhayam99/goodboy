import { knownRecordOf } from '../../../features/inbox/knownRecordOf';
import { readTask } from '../../../features/voice/tasks/readTask';
import type { SliceDeps } from '../../slice-types';
import { newestEntries } from './newestEntries';
import type { LoadTaskReadParams } from './types';

const MAX_READS = 10;
const NOTHING = { records: [], finds: {}, reads: {} };

export const loadTaskRead = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, recordKey }: LoadTaskReadParams): Promise<void> => {
    const record = knownRecordOf({ state: get(), workspaceId, recordKey });
    if (record === null) {
      return;
    }
    const read = await readTask({ state: get(), workspaceId, record });
    set((state) => {
      const held = state.taskFinds[workspaceId] ?? NOTHING;
      return {
        taskFinds: {
          ...state.taskFinds,
          [workspaceId]: {
            ...held,
            reads: newestEntries({
              entries: held.reads,
              key: recordKey,
              value: read,
              max: MAX_READS,
            }),
          },
        },
      };
    });
  };
};
