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
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { linearTaskOf } from '../../../test/storyHarness/linearTaskOf';
import type { InboxProvider } from '../../inbox/types';
import type { LinearIssue } from '../../integrations/linear/client';
import { taskAskOf } from './taskAskOf';
import { aBitbucketPr } from './testing/aBitbucketPr';
import { aGitlabIssue } from './testing/aGitlabIssue';
import { aJiraIssue } from './testing/aJiraIssue';
import { aSentryIssue } from './testing/aSentryIssue';
import { taskLookKit } from './testing/taskLookKit';
import { trackerBindingsOf } from './testing/trackerBindingsOf';
import { trackerRecordOf } from './testing/trackerRecordOf';

const NOW = Date.parse('2026-12-15T12:00:00.000Z');
const REMOTES: Readonly<Record<string, string>> = {
  'ledger-core': 'git@bitbucket.org:acme/ledger-core.git',
  'payments-api': 'git@github.com:northwind/payments-api.git',
  'notify-relay': 'git@gitlab.example.com:northwind/notify-relay.git',
};

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;
let kit: ReturnType<typeof taskLookKit>;
let asked: Array<{ readonly command: string; readonly args: Record<string, unknown> }>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const LINEAR_ISSUE: LinearIssue = {
  id: 'lin-9',
  identifier: 'NW-9',
  title: 'Old cards of the month',
  description: 'The payout card is drawn twice.',
  url: 'https://example.com/northwind/issue/NW-9',
  state: { name: 'Backlog', type: 'backlog' },
  team: { key: 'NW' },
  assignee: null,
  updatedAt: '2026-11-15T09:00:00.000Z',
};

type Answers = Readonly<Partial<Record<InboxProvider, ReadonlyArray<unknown> | Error>>>;

const answerTo = (answers: Answers): void => {
  const reply = (provider: InboxProvider) => (command: string) => (args: unknown) => {
    asked.push({ command, args: typeof args === 'object' && args !== null ? { ...args } : {} });
    const answer = answers[provider] ?? [];
    if (answer instanceof Error) {
      throw answer;
    }
    return answer;
  };
  const gone = (): never => {
    throw new Error('404 not found');
  };
  stubStoryInvoke({
    linear_fetch_issue: gone,
    jira_get_issue: gone,
    linear_search_issues: reply('linear')('linear_search_issues'),
    jira_search_issues: reply('jira')('jira_search_issues'),
    gitlab_search_issues: reply('gitlab')('gitlab_search_issues'),
    bitbucket_list_pull_requests: reply('bitbucket')('bitbucket_list_pull_requests'),
    sentry_fetch_issues: (args: unknown) => ({
      issues: reply('sentry')('sentry_fetch_issues')(args),
      next_cursor: null,
    }),
    gh_run: (args: unknown) => ({
      stdout: JSON.stringify({ items: reply('github')('gh_run')(args) }),
      stderr: '',
      exitCode: 0,
    }),
  });
};

const askedOf = (command: string) => asked.filter((call) => call.command === command);

const hostIssueOf = (repo: string) => ({
  number: 57,
  title: `Issue of ${repo}`,
  body: null,
  html_url: `https://github.com/northwind/${repo}/issues/57`,
  state: 'open',
  updated_at: '2026-12-15T09:00:00Z',
});

const heldIssueOf = (repo: string) =>
  trackerRecordOf({
    github: {
      number: 57,
      title: `Issue of ${repo}`,
      body: '',
      url: `https://github.com/northwind/${repo}/issues/57`,
      state: 'OPEN',
      labels: [],
      updatedAt: '2026-12-15T09:00:00Z',
    },
  });

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  asked = [];
  store.setState({
    ...fx.state,
    currentWorkspaceId: fx.workspace.id,
    projects: (fx.state.projects ?? []).map((project) => ({
      ...project,
      ...(REMOTES[project.name] === undefined ? {} : { remoteUrl: REMOTES[project.name] }),
    })),
    projectSentryLinks: { [fx.workspace.id]: [] },
    workspaceIntegrations: {
      [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }),
    },
    githubStatus: { mode: 'gh-cli', available: true },
  });
  kit = taskLookKit({ store, workspaceId: fx.workspace.id, now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a search held to what Goodboy holds', () => {
  it.each(['the card of the month', 'NW-9'])('asks no host for %s', async (query) => {
    answerTo({ linear: [LINEAR_ISSUE] });

    await store.getState().loadTaskFind({
      workspaceId: fx.workspace.id,
      ask: { ...taskAskOf({ args: { query } }), isHeldOnly: true },
    });

    const finds = Object.values(store.getState().taskFinds[fx.workspace.id]?.finds ?? {});
    expect(asked).toEqual([]);
    expect(finds).toHaveLength(1);
    expect(finds[0]?.rows).toEqual([]);
  });
});

const FOUND: ReadonlyArray<readonly [InboxProvider, unknown, string, string]> = [
  ['linear', LINEAR_ISSUE, 'linear_search_issues', 'Old cards'],
  [
    'jira',
    aJiraIssue({ id: '4', summary: 'Card total is wrong' }),
    'jira_search_issues',
    'Card total',
  ],
  ['gitlab', aGitlabIssue({ id: 4, title: 'payout_card moves' }), 'gitlab_search_issues', 'moves'],
  [
    'github',
    {
      number: 5,
      title: 'PayoutCard flickers',
      body: null,
      html_url: 'https://github.com/northwind/payments-api/issues/5',
      state: 'open',
      updated_at: '2026-12-15T09:00:00Z',
    },
    'gh_run',
    'flickers',
  ],
  [
    'sentry',
    aSentryIssue({ id: '9', title: 'TypeError: total is undefined' }),
    'sentry_fetch_issues',
    'total is undefined',
  ],
  [
    'bitbucket',
    aBitbucketPr({ id: 6, title: 'Round the payout card' }),
    'bitbucket_list_pull_requests',
    'Round the',
  ],
];

describe('look.tasks at the host', () => {
  it.each(FOUND)(
    'asks %s itself when what is held has nothing',
    async (provider, issue, command, title) => {
      kit.hold({ records: [], providers: [provider] });
      answerTo({ [provider]: [issue] });

      const read = await kit.tasks({
        query: 'la nuova card dei pagamenti',
        gloss: 'the new payout card',
        tracker: provider,
      });

      expect(askedOf(command).length).toBeGreaterThan(0);
      expect(asked.every((call) => call.command === command)).toBe(true);
      expect(read.tasks?.[0]?.title).toContain(title);
      expect(read.searched?.[0]).toMatch(/its own search.* found 1$/u);
    },
  );

  it('asks the errors by message, then by the file and the route', async () => {
    kit.hold({ records: [], providers: ['sentry'] });
    answerTo({});

    const read = await kit.tasks({ query: 'the payout card', tracker: 'Sentry' });

    expect(askedOf('sentry_fetch_issues').map((call) => call.args.query)).toEqual([
      'is:unresolved message:"*payout*" message:"*card*"',
      'is:unresolved stack.filename:"*payout*" stack.filename:"*card*"',
      'is:unresolved transaction:"*payout*" transaction:"*card*"',
    ]);
    expect(read.text).toBe('Nothing fits in what was searched.');
    expect(read.searched).toEqual(['Sentry: 0 open errors read here, its own search found 0']);
  });

  it('asks nobody when what is held already fits', async () => {
    kit.hold({
      records: [
        trackerRecordOf({
          sentry: aSentryIssue({ id: '1', title: 'PayoutCard has no total' }),
        }),
      ],
    });
    answerTo({});

    const read = await kit.tasks({ query: 'payout card', tracker: 'sentry' });

    expect(asked).toEqual([]);
    expect(read.total).toBe(1);
  });

  it('says which tracker did not answer, and never that nothing exists', async () => {
    kit.hold({ records: [], providers: ['sentry', 'linear'] });
    store.setState({
      workspaceIntegrations: {
        [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }).filter(
          ({ provider }) => provider === 'sentry' || provider === 'linear',
        ),
      },
      githubStatus: { mode: 'absent', available: false },
    });
    answerTo({ sentry: new Error('401 unauthorized') });

    const read = await kit.tasks({ query: 'payout card' });

    expect(read.text).toBe('Nothing fits in the part that was read.');
    expect(read.notSearched).toEqual([
      'Sentry itself: the connection was refused, it may need a new sign-in',
    ]);
    expect(read.searched).toEqual(['Linear: 0 open tasks read here, its own search found 0']);
  });

  it('stops waiting for a host that never answers and keeps the others', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    kit.hold({ records: [], providers: ['sentry', 'linear'] });
    store.setState({ githubStatus: { mode: 'absent', available: false } });
    answerTo({ linear: [LINEAR_ISSUE] });
    stubStoryInvoke({
      linear_search_issues: [LINEAR_ISSUE],
      jira_search_issues: [],
      gitlab_search_issues: [],
      bitbucket_list_pull_requests: [],
      sentry_fetch_issues: () => new Promise(() => undefined),
    });

    const pending = kit.tasks({ query: 'payout card' });
    await vi.advanceTimersByTimeAsync(6100);
    const read = await pending;

    expect(read.tasks?.map(({ id }) => id)).toEqual(['NW-9']);
    expect(read.notSearched).toEqual(["Sentry itself: it didn't answer in time"]);
  });

  it('offers the nearest with how many were read when nothing fits', async () => {
    kit.hold({
      records: [
        trackerRecordOf({
          sentry: aSentryIssue({ id: '1', title: 'Payout list is empty' }),
        }),
        trackerRecordOf({ sentry: aSentryIssue({ id: '2', title: 'Login failed' }) }),
      ],
    });
    answerTo({});

    const read = await kit.tasks({ query: 'payout card', tracker: 'sentry' });

    expect(read.tasks).toEqual([]);
    expect(read.nearest?.map(({ title }) => title)).toEqual(['Payout list is empty']);
    expect(read.searched).toEqual(['Sentry: 2 open errors read here, its own search found 0']);
  });

  it('says that more errors exist than the page that is held', async () => {
    kit.hold({
      records: Array.from({ length: 25 }, (_unused, index) =>
        trackerRecordOf({
          sentry: aSentryIssue({ id: String(index), title: `Payout ${index} failed` }),
        }),
      ),
    });
    answerTo({});

    const read = await kit.tasks({ tracker: 'sentry' });

    expect(asked).toEqual([]);
    expect(read.total).toBe(25);
    expect(read.isTruncated).toBe(true);
    expect(read.searched).toEqual([
      'Sentry: 25 open errors read here, the newest only, more exist',
    ]);
  });

  it('keeps the old list for no words at all, and names the errors aside', async () => {
    kit.hold({
      records: [
        linearTaskOf({
          id: 'lin-1',
          identifier: 'NW-1',
          title: 'Mine',
          updatedAt: '2026-12-15T09:00:00.000Z',
        }),
        linearTaskOf({
          id: 'lin-2',
          identifier: 'NW-2',
          title: 'Of nobody',
          updatedAt: '2026-12-15T09:00:00.000Z',
          isAssigned: false,
        }),
        trackerRecordOf({ sentry: aSentryIssue({ id: '1', title: 'Payout failed' }) }),
      ],
      providers: ['jira', 'gitlab', 'github'],
    });
    answerTo({});

    const read = await kit.tasks({});

    expect(asked).toEqual([]);
    expect(read.tasks?.map(({ title }) => title)).toEqual(['Mine']);
    expect(read.alsoOpen).toEqual(['Sentry: 1 open error']);
  });

  it('asks the hosts for the list nobody has read yet instead of saying none', async () => {
    answerTo({ linear: [LINEAR_ISSUE] });

    const read = await kit.tasks({ tracker: 'linear' });

    expect(askedOf('linear_search_issues')[0]?.args).toMatchObject({
      phrases: [],
      state: 'open',
      isMine: true,
    });
    expect(read.total).toBe(1);
  });

  it('asks for done ones and for only mine in the words of each host', async () => {
    kit.hold({ records: [], providers: ['sentry'] });
    answerTo({});

    await kit.tasks({ query: 'card', state: 'done', whose: 'mine' });

    expect(askedOf('sentry_fetch_issues')[0]?.args.query).toBe(
      'is:resolved assigned:me message:"*card*"',
    );
    expect(askedOf('linear_search_issues')[0]?.args).toMatchObject({
      phrases: [['card']],
      state: 'done',
      isMine: true,
    });
    expect(askedOf('gitlab_search_issues')[0]?.args).toMatchObject({
      projectPath: 'northwind/notify-relay',
      state: 'done',
      isMine: true,
    });
    expect(String(askedOf('gh_run')[0]?.args.args)).toContain(
      'q=card repo:northwind/payments-api is:issue state:closed assignee:@me',
    );
  });

  it('opens the exact code at its host when it is not held', async () => {
    stubStoryInvoke({ linear_fetch_issue: LINEAR_ISSUE });
    kit.hold({ records: [], providers: ['linear'] });

    const read = await kit.tasks({ query: 'NW-9', tracker: 'linear' });

    expect(read.tasks?.map(({ id }) => id)).toEqual(['NW-9']);
  });

  it('names the tracker when even the repositories of a number never answer', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    store.setState((state) => ({
      projects: state.projects.map((project) => ({ ...project, remoteUrl: undefined })),
    }));
    stubStoryInvoke({ worktree_remote_url: () => new Promise(() => undefined) });
    kit.hold({ records: [], providers: ['github'] });

    const pending = kit.tasks({ query: '#57', tracker: 'github' });
    await vi.advanceTimersByTimeAsync(11_000);
    const read = await pending;

    expect(read.notSearched).toEqual(["GitHub itself: it didn't answer in time"]);
  });

  it.each(['Slack', 'Slack threads'])(
    'sends "%s" to the Team page instead of calling it not connected',
    async (tracker) => {
      const read = await kit.tasks({ query: 'the release', tracker });

      expect(read.text).toBe('Slack threads are on the Team page.');
      expect(asked).toEqual([]);
    },
  );

  it('names the Team page when the words ask for Slack and nothing fits', async () => {
    kit.hold({ records: [], providers: ['linear'] });
    answerTo({});

    const read = await kit.tasks({ query: 'the slack thread of the release' });

    expect(read.text).toBe(
      'Nothing fits in what was searched. Slack threads are on the Team page.',
    );
  });

  it('names the trackers that are there when the one said is not', async () => {
    store.setState({
      workspaceIntegrations: {
        [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }).filter(
          ({ provider }) => provider === 'linear',
        ),
      },
      githubStatus: { mode: 'absent', available: false },
    });

    const read = await kit.tasks({ tracker: 'Sentry' });

    expect(read.text).toBe("Sentry isn't a tracker connected here. These are: Linear.");
  });

  it('keeps one project when the person names it', async () => {
    kit.hold({
      records: [
        trackerRecordOf({ sentry: aSentryIssue({ id: '1', title: 'Payout failed' }) }),
        trackerRecordOf({
          sentry: aSentryIssue({
            id: '2',
            title: 'Relay failed',
            project: { slug: 'notify-relay', name: null },
          }),
        }),
      ],
    });
    answerTo({});

    const read = await kit.tasks({ tracker: 'sentry', project: 'notify relay' });

    expect(read.tasks?.map(({ title }) => title)).toEqual(['Relay failed']);
  });

  it('asks the host for a project whose tasks the list never held', async () => {
    kit.hold({ records: [heldIssueOf('ledger-core')], providers: ['github'] });
    answerTo({ github: [hostIssueOf('payments-api')] });

    const read = await kit.tasks({ tracker: 'github', project: 'payments api', whose: 'mine' });

    expect(String(askedOf('gh_run')[0]?.args.args)).toContain('repo:northwind/payments-api');
    expect(read.tasks?.map(({ title }) => title)).toEqual(['Issue of payments-api']);
  });

  it('keeps a number to the project the person names', async () => {
    kit.hold({ records: [heldIssueOf('ledger-core')], providers: ['github'] });
    answerTo({});

    const other = await kit.tasks({ query: '#57', tracker: 'github', project: 'payments api' });
    const any = await kit.tasks({ query: '#57', tracker: 'github' });

    expect(other.tasks).toEqual([]);
    expect(any.tasks?.map(({ title }) => title)).toEqual(['Issue of ledger-core']);
  });

  it('finds a number that is done, whatever state is asked', async () => {
    kit.hold({ records: [{ ...heldIssueOf('ledger-core'), state: 'done' }] });
    answerTo({});

    const read = await kit.tasks({ query: '#57', tracker: 'github' });

    expect(read.total).toBe(1);
  });

  it('keeps what one repository found when another never answers', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    store.setState((state) => ({
      projects: state.projects.map((project) => ({
        ...project,
        remoteUrl: `git@github.com:northwind/${project.name}.git`,
      })),
    }));
    stubStoryInvoke({
      gh_run: (args: unknown) =>
        JSON.stringify(args).includes('ledger-core')
          ? new Promise(() => undefined)
          : {
              stdout: JSON.stringify({
                items: JSON.stringify(args).includes('payments-api')
                  ? [hostIssueOf('payments-api')]
                  : [],
              }),
              stderr: '',
              exitCode: 0,
            },
    });
    kit.hold({ records: [], providers: ['github'] });

    const pending = kit.tasks({ query: 'issue payments', tracker: 'github' });
    await vi.advanceTimersByTimeAsync(6100);
    const read = await pending;

    expect(read.tasks?.map(({ title }) => title)).toEqual(['Issue of payments-api']);
    expect(read.notSearched).toEqual(["A part of GitHub: it didn't answer in time"]);
  });

  it('fits the longest rows in what one read may hold', async () => {
    const long = 'PayoutCard keeps a very long title that goes on '.repeat(8);
    kit.hold({
      records: Array.from({ length: 40 }, (_unused, index) =>
        trackerRecordOf({
          sentry: aSentryIssue({ id: String(index), title: long, culprit: long }),
        }),
      ),
    });
    answerTo({ linear: new Error('offline'), jira: new Error('offline') });

    const read = await kit.tasks({ query: 'payout card' });

    expect(read.total).toBe(40);
    expect(JSON.stringify(read).length).toBeLessThan(VOICE_LOOP_LIMITS.resultChars);
  });

  it('searches the words when what looks like a code is none', async () => {
    kit.hold({
      records: [
        trackerRecordOf({ sentry: aSentryIssue({ id: '1', title: 'Bad utf-8 codec in Card' }) }),
      ],
    });
    answerTo({});

    const read = await kit.tasks({ query: 'utf-8 codec' });

    expect(read.tasks?.map(({ title }) => title)).toEqual(['Bad utf-8 codec in Card']);
  });

  it('keeps two pull requests with one number apart, each in its repository', async () => {
    store.setState((state) => ({
      projects: state.projects.map((project) => ({
        ...project,
        remoteUrl: `git@bitbucket.org:acme/${project.name}.git`,
      })),
    }));
    stubStoryInvoke({
      bitbucket_list_pull_requests: (args: unknown) => {
        const repo = /ledger-core|payments-api|notify-relay/u.exec(JSON.stringify(args))?.[0];
        return repo === 'notify-relay'
          ? []
          : [
              aBitbucketPr({
                id: 6,
                title: `Card of ${repo}`,
                webUrl: `https://bitbucket.org/acme/${repo}/pull-requests/6`,
              }),
            ];
      },
      bitbucket_list_pull_request_comments: [],
    });
    kit.hold({ records: [], providers: ['bitbucket'] });

    const read = await kit.tasks({ query: 'card', tracker: 'bitbucket' });
    const opened = await Promise.all((read.tasks ?? []).map(({ task }) => kit.task(task)));

    expect(opened.map(({ title }) => title).sort()).toEqual([
      'Card of ledger-core',
      'Card of payments-api',
    ]);
  });

  it('keeps the rows of a tracker that names no project, and says so', async () => {
    kit.hold({
      records: [
        linearTaskOf({ id: 'lin-1', identifier: 'NW-1', title: 'Card', updatedAt: '2026-12-15' }),
      ],
    });
    answerTo({});

    const read = await kit.tasks({ query: 'card', tracker: 'linear', project: 'payments api' });

    expect(read.total).toBe(1);
    expect(read.searched?.[0]).toContain('from every project, it names none');
  });

  it('opens the first of three hundred rows', async () => {
    kit.hold({
      records: Array.from({ length: 300 }, (_unused, index) =>
        trackerRecordOf({
          sentry: aSentryIssue({
            id: String(index),
            title: `Card ${index} failed`,
            lastSeen: new Date(NOW - index * 1000).toISOString(),
          }),
        }),
      ),
    });
    stubStoryInvoke({ sentry_fetch_issue_detail: { title: '', culprit: null, frames: [] } });

    const read = await kit.tasks({ query: 'card', tracker: 'sentry' });
    const first = await kit.task(read.tasks?.[0]?.task ?? '');

    expect(read.total).toBe(300);
    expect(first.title).toBe('Card 0 failed');
  });

  it('names the part of a host that did not answer', async () => {
    store.setState((state) => ({
      projects: state.projects.map((project) => ({
        ...project,
        remoteUrl: `git@github.com:northwind/${project.name}.git`,
      })),
    }));
    stubStoryInvoke({
      gh_run: (args: unknown) =>
        JSON.stringify(args).includes('ledger-core')
          ? { stdout: '', stderr: 'HTTP 403: forbidden', exitCode: 1 }
          : { stdout: '{"items":[]}', stderr: '', exitCode: 0 },
    });
    kit.hold({ records: [], providers: ['github'] });

    const read = await kit.tasks({ query: 'card', tracker: 'github' });

    expect(read.text).toBe('Nothing fits in the part that was read.');
    expect(read.notSearched?.[0]).toMatch(/^A part of GitHub: /u);
    expect(read.searched?.[0]).toContain('of issues, not of pull requests, found 0');
  });

  it('says it when a host does not know which account is theirs', async () => {
    store.setState({
      workspaceIntegrations: {
        [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }).map((binding) =>
          binding.provider === 'bitbucket'
            ? { ...binding, config: { workspaceSlug: 'acme', email: 'robin@example.com' } }
            : binding,
        ),
      },
    });
    kit.hold({ records: [], providers: ['bitbucket'] });
    answerTo({});

    const read = await kit.tasks({ tracker: 'bitbucket', whose: 'mine' });

    expect(read.notSearched).toEqual(["Bitbucket itself: it doesn't know which account is theirs"]);
  });

  it('shows the state the host gives now, not the one that is held', async () => {
    kit.hold({
      records: [
        {
          ...linearTaskOf({
            id: 'lin-9',
            identifier: 'NW-9',
            title: 'Card',
            updatedAt: '2026-12-01T09:00:00.000Z',
          }),
          url: LINEAR_ISSUE.url,
        },
      ],
    });
    answerTo({
      linear: [{ ...LINEAR_ISSUE, title: 'Card', state: { name: 'Done', type: 'completed' } }],
    });

    const read = await kit.tasks({ query: 'card', tracker: 'linear', state: 'done' });

    expect(read.tasks?.map(({ state }) => state)).toEqual(['Done']);
  });
});
