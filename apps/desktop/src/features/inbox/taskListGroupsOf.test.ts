// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { nextSessionId } from '@goodboy/types/testing';
import type { InboxRecord } from './types';
import { anAssignedRecord, anInboxRecord } from './testing/anInboxRecord';
import { TASK_GROUP_BYS, taskGroupsOf, type TaskGroupBy } from './taskGroups';
import { taskListGroupsOf } from './taskListGroupsOf';

const NOW = Date.parse('2026-12-29T09:00:00Z');
const DAY = 86_400_000;

type AgoParams = {
  readonly days: number;
};

const ago = ({ days }: AgoParams): string => new Date(NOW - days * DAY).toISOString();

type SummaryParams = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly query?: string;
  readonly groupBy?: TaskGroupBy;
};

const summary = ({ records, query = '', groupBy = 'people' }: SummaryParams) =>
  taskListGroupsOf({ records, groupBy, projectNames: {}, query, now: NOW }).map((group) => [
    group.label,
    group.records.map((record) => record.key),
  ]);

const OLD_LABEL = 'No change in 60 days';

describe('taskListGroupsOf, by people', () => {
  it('puts yours first, then in progress, in review and to do, newest first in each', () => {
    const records = [
      anInboxRecord({ key: 'error', updatedAt: ago({ days: 0 }) }),
      anAssignedRecord({ key: 'todo-new', updatedAt: ago({ days: 1 }) }),
      anAssignedRecord({ key: 'todo-older', updatedAt: ago({ days: 2 }) }),
      anAssignedRecord({
        key: 'review',
        state: 'active',
        stateLabel: 'In Review',
        updatedAt: ago({ days: 3 }),
      }),
      anAssignedRecord({
        key: 'progress',
        state: 'active',
        stateLabel: 'In Progress',
        updatedAt: ago({ days: 9 }),
      }),
    ];

    expect(summary({ records })).toEqual([
      ['For you', ['progress', 'review', 'todo-new', 'todo-older']],
      ['Others in your projects', ['error']],
    ]);
  });

  it('draws no line when nothing is old', () => {
    const records = [anAssignedRecord({ key: 'a', updatedAt: ago({ days: 60 }) })];

    expect(summary({ records })).toEqual([['For you', ['a']]]);
  });

  it('leaves only the line when everything is old', () => {
    const records = [
      anAssignedRecord({ key: 'a', updatedAt: ago({ days: 90 }) }),
      anInboxRecord({ key: 'b', updatedAt: ago({ days: 61 }) }),
    ];

    expect(summary({ records })).toEqual([[OLD_LABEL, ['b', 'a']]]);
  });

  it('never folds what is yours and in progress, in review or in a session', () => {
    const old = ago({ days: 400 });
    const records = [
      anAssignedRecord({ key: 'progress', state: 'active', stateLabel: 'Doing', updatedAt: old }),
      anAssignedRecord({
        key: 'review',
        state: 'active',
        stateLabel: 'In review',
        updatedAt: old,
      }),
      { ...anAssignedRecord({ key: 'session', updatedAt: old }), linkedSessionId: nextSessionId() },
      anAssignedRecord({ key: 'todo', updatedAt: old }),
      anAssignedRecord({ key: 'done', state: 'done', stateLabel: 'Done', updatedAt: old }),
    ];

    expect(summary({ records })).toEqual([
      ['For you', ['progress', 'review', 'session']],
      [OLD_LABEL, ['done', 'todo']],
    ]);
  });

  it.each([true, false])(
    'keeps an old GitLab merge request assigned to you under For you (draft %s)',
    (isDraft) => {
      const record = anInboxRecord({
        key: 'gitlab:mr:202',
        provider: 'gitlab',
        kind: 'mr',
        state: 'open',
        stateLabel: 'Open',
        updatedAt: ago({ days: 90 }),
        payload: {
          provider: 'gitlab',
          kind: 'mr',
          host: 'gitlab.com',
          mr: {
            id: 202,
            iid: 12,
            projectId: 5,
            title: 'Retry ledger sync',
            description: null,
            state: 'opened',
            webUrl: 'https://gitlab.com/harborline/ledger-core/-/merge_requests/12',
            sourceBranch: 'retry-sync',
            targetBranch: 'main',
            draft: isDraft,
            hasConflicts: false,
            mergeStatus: 'can_be_merged',
            updatedAt: ago({ days: 90 }),
          },
        },
      });

      expect(summary({ records: [record] })).toEqual([['For you', ['gitlab:mr:202']]]);
    },
  );

  it('keeps a task with no date in its group: unknown is not old', () => {
    expect(summary({ records: [anInboxRecord({ key: 'a', updatedAt: '' })] })).toEqual([
      ['Others in your projects', ['a']],
    ]);
  });

  it('folds nothing during a search, so what was typed is found in its group', () => {
    const records = [anInboxRecord({ key: 'a', updatedAt: ago({ days: 200 }) })];

    expect(summary({ records, query: 'ledger' })).toEqual([['Others in your projects', ['a']]]);
  });
});

describe('taskListGroupsOf, a grouping the person chose', () => {
  it.each(TASK_GROUP_BYS.filter((groupBy) => groupBy !== 'people'))(
    'leaves %s as it was: old tasks in place, newest first',
    (groupBy) => {
      const records = [
        anAssignedRecord({ key: 'old', updatedAt: ago({ days: 200 }) }),
        anAssignedRecord({ key: 'new', updatedAt: ago({ days: 1 }) }),
        anAssignedRecord({
          key: 'progress',
          state: 'active',
          stateLabel: 'Doing',
          updatedAt: ago({ days: 3 }),
        }),
      ];

      const groups = taskListGroupsOf({ records, groupBy, projectNames: {}, query: '', now: NOW });

      expect(groups).toEqual(taskGroupsOf({ records, groupBy, projectNames: {} }));
      expect(groups.flatMap((group) => group.records)).toHaveLength(records.length);
    },
  );
});
