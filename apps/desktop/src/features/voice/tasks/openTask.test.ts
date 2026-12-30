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

import { VOICE_LOOP_LIMITS } from '@goodboy/core/voice';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import type { InboxRecord } from '../../inbox/types';
import { aBitbucketPr } from './testing/aBitbucketPr';
import { aGitlabIssue } from './testing/aGitlabIssue';
import { aJiraIssue } from './testing/aJiraIssue';
import { aSentryIssue } from './testing/aSentryIssue';
import { taskLookKit } from './testing/taskLookKit';
import { trackerBindingsOf } from './testing/trackerBindingsOf';
import { trackerRecordOf } from './testing/trackerRecordOf';

const NOW = Date.parse('2026-12-15T12:00:00.000Z');
const AT = '2026-12-15T11:00:00.000Z';

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;
let kit: ReturnType<typeof taskLookKit>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({
    ...fx.state,
    currentWorkspaceId: fx.workspace.id,
    projectSentryLinks: { [fx.workspace.id]: [] },
    workspaceIntegrations: {
      [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }),
    },
    githubStatus: { mode: 'absent', available: false },
  });
  kit = taskLookKit({ store, workspaceId: fx.workspace.id, now: NOW });
});

const openFirst = async (record: InboxRecord) => {
  kit.hold({ records: [record] });
  const read = await kit.tasks({ query: 'card', tracker: record.provider });
  return kit.task(read.tasks?.[0]?.task ?? '');
};

const note = { system: false, resolvable: false, resolved: null, position: null };

const COMMENTED: ReadonlyArray<readonly [string, InboxRecord, Record<string, unknown>]> = [
  [
    'Linear',
    linearTaskOf({ id: 'lin-1', identifier: 'NW-1', title: 'Card', updatedAt: AT }),
    {
      linear_fetch_issue_comments: [
        { id: 'c', body: 'Seen on Monday', createdAt: AT, parent: null, user: { name: 'Dana' } },
      ],
    },
  ],
  [
    'Jira',
    trackerRecordOf({ jira: aJiraIssue({ id: '1', summary: 'Card' }) }),
    {
      jira_list_comments: [
        {
          id: 'c',
          author: { accountId: 'd', displayName: 'Dana' },
          body: 'Seen on Monday',
          created: AT,
          updated: AT,
        },
      ],
    },
  ],
  [
    'GitHub',
    trackerRecordOf({
      github: {
        number: 5,
        title: 'Card',
        body: '',
        url: 'https://github.com/northwind/payments-api/issues/5',
        state: 'OPEN',
        labels: [],
        updatedAt: AT,
      },
    }),
    {
      gh_run: {
        stdout: JSON.stringify([
          { id: 1, user: { login: 'Dana' }, body: 'Seen on Monday', created_at: AT, html_url: '' },
        ]),
        stderr: '',
        exitCode: 0,
      },
    },
  ],
  [
    'GitLab',
    trackerRecordOf({ gitlab: aGitlabIssue({ id: 5, title: 'Card' }) }),
    {
      gitlab_list_issue_discussions: [
        {
          id: 'd',
          individualNote: true,
          notes: [
            {
              ...note,
              id: 1,
              body: 'changed the label',
              author: null,
              createdAt: AT,
              system: true,
            },
            { ...note, id: 2, body: 'Seen on Monday', author: { name: 'Dana' }, createdAt: AT },
          ],
        },
      ],
    },
  ],
];

describe('look.task', () => {
  it.each(COMMENTED)('reads the comments of a %s task', async (_name, record, answers) => {
    stubStoryInvoke(answers);

    const read = await openFirst(record);

    expect(read.comments).toEqual(['Dana, 1h ago: Seen on Monday']);
    expect(read.title).toBe('Card');
    expect(read.notRead).toBeUndefined();
  });

  it('reads how often an error happens, its place and the top of its stack', async () => {
    stubStoryInvoke({
      sentry_fetch_issue_detail: {
        title: 'TypeError',
        culprit: 'src/Card.tsx',
        frames: [
          { filename: 'src/App.tsx', function: 'render', line_no: 4, in_app: true },
          { filename: 'node_modules/ui/index.js', function: 'draw', line_no: 9, in_app: false },
          { filename: 'src/Card.tsx', function: 'totalOf', line_no: 42, in_app: true },
        ],
      },
    });

    const read = await openFirst(
      trackerRecordOf({
        sentry: aSentryIssue({ id: '1', title: 'Card has no total', culprit: 'src/Card.tsx' }),
      }),
    );

    expect(read.stack).toEqual(['src/Card.tsx:42 in totalOf', 'src/App.tsx:4 in render']);
    expect(read.often).toContain('12 times, 3 people');
    expect(read.place).toBe('src/Card.tsx');
  });

  it('keeps what is held and says the comments were not read when the host fails', async () => {
    stubStoryInvoke({
      jira_list_comments: () => {
        throw new Error('403 forbidden');
      },
    });

    const read = await openFirst(
      trackerRecordOf({ jira: aJiraIssue({ id: '1', summary: 'Card', description: 'Why.' }) }),
    );

    expect(read.text).toBe('Why.');
    expect(read.notRead).toBe('The comments: this connection may not read it');
  });

  it('says so when a pull request has no repository to ask', async () => {
    const read = await openFirst(
      trackerRecordOf({ bitbucket: aBitbucketPr({ id: 1, title: 'Card' }) }),
    );

    expect(read.notRead).toBe('The comments: nothing of it is set for this workspace');
  });

  it('hides a key in the text and the comments of a task, also where the text is cut', async () => {
    const key = `ghp_${'a1B2'.repeat(9)}`;
    stubStoryInvoke({
      jira_list_comments: [
        {
          id: '1',
          author: { accountId: 'd', displayName: 'Dana' },
          body: `${'word '.repeat(36)}${key}`,
          created: AT,
          updated: AT,
        },
      ],
    });

    const read = await openFirst(
      trackerRecordOf({
        jira: aJiraIssue({
          id: '1',
          summary: `Card ${key}`,
          description: `${'word '.repeat(177)}${key}`,
        }),
      }),
    );

    expect(read.title).toBe('Card [secret]');
    expect(JSON.stringify(read)).not.toContain('ghp_');
  });

  it('hides a key that sits where a huge text stops being read', async () => {
    const block = `-----BEGIN PRIVATE KEY-----\n${'MIIEfake'.repeat(2_400)}\n-----END PRIVATE KEY-----`;
    const lead = `${block} `.padEnd(19_990, 'word ');
    const text = `${lead} ghp_${'a1B2'.repeat(9)} and more`;
    stubStoryInvoke({
      jira_list_comments: [
        {
          id: '1',
          author: { accountId: 'd', displayName: 'Dana' },
          body: `${block} `.padEnd(19_985, ' ').concat(`ghp_${'a1B2'.repeat(9)}`),
          created: AT,
          updated: AT,
        },
      ],
    });

    const read = await openFirst(
      trackerRecordOf({ jira: aJiraIssue({ id: '1', summary: 'Card', description: text }) }),
    );

    expect(read.text).toContain('[secret]');
    expect(JSON.stringify(read)).not.toContain('ghp_');
  });

  it('keeps a title that only talks about a secret', async () => {
    const title = 'Card: secret rotation fails, password expired';
    stubStoryInvoke({ jira_list_comments: [] });

    const read = await openFirst(
      trackerRecordOf({ jira: aJiraIssue({ id: '1', summary: title }) }),
    );

    expect(read.title).toBe(title);
  });

  it('fits a very long task with many comments in one read', async () => {
    const long = 'A sentence that goes on and on. '.repeat(400);
    stubStoryInvoke({
      jira_list_comments: Array.from({ length: 30 }, (_unused, index) => ({
        id: String(index),
        author: { accountId: 'd', displayName: long },
        body: long,
        created: AT,
        updated: AT,
      })),
    });

    const read = await openFirst(
      trackerRecordOf({
        jira: aJiraIssue({ id: '1', summary: `Card ${long}`, description: long }),
      }),
    );

    expect(read.comments).toHaveLength(3);
    expect(read.olderLeftOut).toBe(27);
    expect(read.isTruncated).toBe(true);
    expect(JSON.stringify(read).length).toBeLessThan(VOICE_LOOP_LIMITS.resultChars);
  });
});
