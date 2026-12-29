import { withinLimit } from '../../../features/commands/answers/withinLimit';
import { newestRecordOf } from '../../../features/inbox/newestRecordOf';
import { findTasks } from '../../../features/voice/tasks/findTasks';
import { MAX_TASK_ROWS } from '../../../features/voice/tasks/MAX_TASK_ROWS';
import { taskAskKeyOf } from '../../../features/voice/tasks/taskAskKeyOf';
import type { SliceDeps } from '../../slice-types';
import { newestEntries } from './newestEntries';
import { taskFindReads } from './taskFindReads';
import type { LoadTaskFindParams } from './types';

const MAX_FINDS = 6;
const MAX_RECORDS = 100;
const LINKS_LIMIT_MS = 1000;
const NOTHING = { records: [], finds: {}, reads: {} };

export const loadTaskFind = ({ set, get }: SliceDeps) => {
  return async ({ workspaceId, ask }: LoadTaskFindParams): Promise<void> => {
    const key = taskAskKeyOf({ ask });
    const claim = taskFindReads.finds.claim({ key: `${workspaceId}:${key}` });
    if (get().projectSentryLinks[workspaceId] === undefined) {
      await Promise.allSettled([
        withinLimit({
          read: get().loadProjectSentryLinks({ workspaceId }),
          limitMs: LINKS_LIMIT_MS,
        }),
      ]);
    }
    const found = await findTasks({ state: get(), workspaceId, ask });
    if (!claim.isCurrent()) {
      return;
    }
    const find = {
      ...found,
      rows: found.rows.slice(0, MAX_TASK_ROWS),
      total: found.rows.length,
      foundAt: Date.now(),
    };
    set((state) => {
      const held = state.taskFinds[workspaceId] ?? NOTHING;
      const shown = [...find.rows, ...find.nearest].map(
        (record) =>
          newestRecordOf({ records: [record, ...held.records], key: record.key }) ?? record,
      );
      const keys = new Set(shown.map((record) => record.key));
      return {
        taskFinds: {
          ...state.taskFinds,
          [workspaceId]: {
            ...held,
            records: [...held.records.filter((record) => !keys.has(record.key)), ...shown].slice(
              -MAX_RECORDS,
            ),
            finds: newestEntries({
              entries: held.finds,
              key,
              value: find,
              max: MAX_FINDS,
            }),
          },
        },
      };
    });
  };
};
