vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { githubPrRecordOf } from '../../../test/storyHarness/githubPrRecordOf';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import type { RawArgs } from '../../commands/rawArgs';
import type { InboxRecord } from '../../inbox/types';
import { handleTableOf } from '../tools/handleTableOf';
import { runLookTool } from '../tools/runLookTool';
import { warmLooks } from '../tools/warmLooks';
import { aBitbucketPr } from './testing/aBitbucketPr';
import { aGitlabIssue } from './testing/aGitlabIssue';
import { aJiraIssue } from './testing/aJiraIssue';
import { aSentryIssue } from './testing/aSentryIssue';
import { trackerRecordOf } from './testing/trackerRecordOf';

const NOW = Date.parse('2026-12-15T12:00:00.000Z');

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

type HeldParams = {
  readonly record: InboxRecord;
};

type LookParams = {
  readonly args: RawArgs;
};

const NEWER: ReadonlyArray<InboxRecord> = Array.from({ length: 13 }, (_unused, index) =>
  linearTaskOf({
    id: `lin-newer-${index}`,
    identifier: `NW-${100 + index}`,
    title: `Export the ledger, part ${index}`,
    updatedAt: '2026-12-15T11:00:00.000Z',
  }),
);

const hold = ({ record }: HeldParams): void =>
  store.setState({
    currentWorkspaceId: fx.workspace.id,
    githubStatus: { mode: 'absent', available: false },
    trackerSources: {
      [fx.workspace.id]: {
        linear: { fetchedAt: NOW, records: NEWER },
        [record.provider]: {
          fetchedAt: NOW,
          records: record.provider === 'linear' ? [...NEWER, record] : [record],
        },
      },
    },
  });

const look = async ({ args }: LookParams): Promise<string> => {
  const looks = [{ tool: 'look.tasks', args }];
  const handles = handleTableOf();
  const workspaceId = fx.workspace.id;
  await warmLooks({ looks, state: store.getState(), workspaceId, handles });
  const run = runLookTool({
    tool: 'look.tasks',
    args,
    state: store.getState(),
    handles,
    workspaceId,
    now: NOW,
  });
  return JSON.stringify(run);
};

const GITHUB_ISSUE = {
  number: 57,
  title: 'The list jumps',
  body: 'It happens when the PayoutCard is drawn twice.',
  url: 'https://github.com/northwind/payments-api/issues/57',
  state: 'OPEN',
  labels: [],
  updatedAt: '2026-12-15T09:00:00.000Z',
};

const HELD: ReadonlyArray<readonly [string, InboxRecord, string]> = [
  [
    'a Sentry error, whose place is a file',
    trackerRecordOf({
      sentry: aSentryIssue({
        id: '4K',
        title: "TypeError: can't read 'total' of undefined",
        culprit: 'src/payouts/PayoutCard.tsx',
      }),
    }),
    "can't read 'total'",
  ],
  [
    'a Linear issue',
    linearTaskOf({
      id: 'lin-42',
      identifier: 'NW-42',
      title: 'PayoutCard loses the total',
      updatedAt: '2026-12-15T09:00:00.000Z',
    }),
    'loses the total',
  ],
  [
    'a Jira issue nobody holds, by its text',
    trackerRecordOf({
      jira: aJiraIssue({
        id: '12',
        summary: 'Wrong total after the switch',
        description: 'See `payout-card` on the ledger page.',
      }),
    }),
    'Wrong total',
  ],
  ['a GitHub issue, by its text', trackerRecordOf({ github: GITHUB_ISSUE }), 'The list jumps'],
  [
    'a GitHub pull request',
    githubPrRecordOf({
      number: 61,
      title: 'Show the new payouts card',
      headBranch: 'nw/card',
      updatedAt: '2026-12-15T09:00:00.000Z',
    }),
    'Show the new',
  ],
  [
    'a GitLab issue',
    trackerRecordOf({ gitlab: aGitlabIssue({ id: 9, title: 'Move payout_card to the top' }) }),
    'to the top',
  ],
  [
    'a Bitbucket pull request',
    trackerRecordOf({ bitbucket: aBitbucketPr({ id: 8, title: 'Round the payout card' }) }),
    'Round the',
  ],
];

describe('look.tasks over what Goodboy holds', () => {
  it.each(HELD)('finds %s from the words of the person', async (_name, record, title) => {
    hold({ record });

    const english = await look({ args: { query: 'the new payout card' } });
    const italian = await look({
      args: { query: 'la nuova card dei pagamenti', gloss: 'payout card' },
    });

    expect(english).toContain(title);
    expect(italian).toContain(title);
    expect(english).not.toContain('Export the ledger');
  });
});
