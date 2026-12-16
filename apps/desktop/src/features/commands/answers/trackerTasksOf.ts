import type { SessionId } from '@goodboy/types';
import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import { recordSessionId } from '../../inbox/recordSessionId';
import { INBOX_PROVIDERS } from '../../inbox/types';
import type { AppStore } from '../../../store/store';
import { formatAge } from '../../../shared/utils/time/formatAge';
import type { AnswerFact, AnswerItem } from '../answer';
import { asOfWordOf } from './asOfWordOf';
import { isOpenTrackerTask } from './isOpenTrackerTask';
import { trackerAsOfOf } from './trackerAsOfOf';
import { trackerItemsOf, type TrackerItem } from './trackerItemsOf';
import { trackerItemTargetOf } from './trackerItemTargetOf';

type Params = {
  readonly state: AppStore;
  readonly boardSessionIds: ReadonlySet<SessionId>;
  readonly now: number;
};

export type DatedItem = {
  readonly item: AnswerItem;
  readonly activityAt: number;
};

type TrackerTasks = {
  readonly count: number;
  readonly facts: ReadonlyArray<AnswerFact>;
  readonly items: ReadonlyArray<DatedItem>;
  readonly asOf: number | null;
};

export const trackerTasksOf = ({ state, boardSessionIds, now }: Params): TrackerTasks => {
  const open = trackerItemsOf({ state }).filter(({ record }) => {
    const sessionId = recordSessionId({ record });
    return isOpenTrackerTask({ record }) && (sessionId === null || !boardSessionIds.has(sessionId));
  });
  const bySource = INBOX_PROVIDERS.flatMap((provider) => {
    const items: ReadonlyArray<TrackerItem> = open.filter(
      ({ record }) => record.provider === provider,
    );
    const first = items[0];
    return first === undefined ? [] : [{ provider, items, fetchedAt: first.fetchedAt }];
  });
  const isMixedAge = new Set(bySource.map(({ fetchedAt }) => fetchedAt)).size > 1;
  return {
    count: open.length,
    facts: bySource.map(({ provider, items, fetchedAt }) => {
      const age = isMixedAge ? asOfWordOf({ at: fetchedAt, now }) : null;
      return {
        label: INBOX_SOURCE_NAME[provider],
        value: age === null ? String(items.length) : `${items.length}, ${age.toLowerCase()}`,
      };
    }),
    items: open.map(({ record }) => ({
      item: {
        key: record.key,
        label: record.title,
        detail: `${INBOX_SOURCE_NAME[record.provider]} ${record.identifier} · ${formatAge({ from: record.updatedAt, now })}`,
        target: trackerItemTargetOf({ record }),
      },
      activityAt: Date.parse(record.updatedAt),
    })),
    asOf: trackerAsOfOf({ state }),
  };
};
