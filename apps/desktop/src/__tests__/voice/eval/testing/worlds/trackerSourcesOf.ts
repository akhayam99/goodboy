import type { AppStore } from '../../../../../store/store';
import { githubPrRecordOf } from '../../../../../test/storyHarness/githubPrRecordOf';
import { linearTaskOf } from '../../../../../test/storyHarness/linearTaskOf';
import type { WorldParams } from './caseWorld';

type Params = Pick<WorldParams, 'fx'>;

export const trackerSourcesOf = ({ fx }: Params): AppStore['trackerSources'] => ({
  [fx.workspace.id]: {
    linear: {
      fetchedAt: Date.now(),
      records: [
        linearTaskOf({
          id: 'lin-42',
          identifier: 'NW-42',
          title: 'New appointments card',
          updatedAt: '2026-12-15T12:00:00.000Z',
        }),
        linearTaskOf({
          id: 'lin-43',
          identifier: 'NW-43',
          title: 'Export payouts to Cascadia',
          updatedAt: '2026-12-15T08:00:00.000Z',
          stateType: 'unstarted',
          stateName: 'Todo',
        }),
        linearTaskOf({
          id: 'lin-44',
          identifier: 'NW-44',
          title: 'Archive old Acme invoices',
          updatedAt: '2026-12-15T12:10:00.000Z',
          stateType: 'completed',
          stateName: 'Done',
        }),
      ],
    },
    github: {
      fetchedAt: Date.now(),
      records: [
        githubPrRecordOf({
          number: 57,
          title: 'Show the new appointments card',
          headBranch: 'nw/NW-42-appointments-card',
          updatedAt: '2026-12-15T12:30:00.000Z',
          checks: 'failure',
        }),
        githubPrRecordOf({
          number: 61,
          title: 'Batch notify-relay retries',
          headBranch: 'nw/batch-retries',
          updatedAt: '2026-12-15T11:30:00.000Z',
          role: 'review-requested',
        }),
      ],
    },
  },
});
