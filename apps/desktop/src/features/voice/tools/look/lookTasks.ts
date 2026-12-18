import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { trackerAsOfOf } from '../../../commands/answers/trackerAsOfOf';
import { trackerTasksOf } from '../../../commands/answers/trackerTasksOf';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import type { LookParams } from './lookParams';

const MAX_ROWS = 12;

export const lookTasks = ({ state, handles, now }: LookParams) => {
  const tracker = trackerTasksOf({ state, boardSessionIds: new Set(), now });
  const asOf = trackerAsOfOf({ state });
  return {
    count: tracker.count,
    dataAge: asOf === null ? null : formatAge({ from: asOf, now }),
    tasks: [...tracker.items]
      .sort((a, b) => b.activityAt - a.activityAt)
      .slice(0, MAX_ROWS)
      .map(({ item }) => ({
        handle: handles.handleOf({ kind: 'record', value: item.key }),
        title: untrustedBlock({ source: 'a task title', text: item.label }),
        detail: item.detail,
      })),
  };
};
