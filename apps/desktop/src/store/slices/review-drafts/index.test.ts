// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AgentId,
  IntegrationCredentialId,
  IsoDateTime,
  PrReviewDraft,
  SessionExternalTask,
  SessionId,
  WorkspaceId,
  IntegrationBindingId,
} from '@goodboy/types';
import type { AppStore } from '../../store';
import type { SetFn } from './types';
import { overridesWithAttribution } from '../../../__tests__/helpers/attributionOverrides';
import { FILE_LEVEL_LINE } from './fileLevel';
import { createReviewDraftsSlice } from './index';

const {
  insertSpy,
  listSpy,
  updateBodySpy,
  deleteSpy,
  markPublishedSpy,
  ghPrDiffSpy,
  fetchPrNodeIdSpy,
  addPullRequestReviewSpy,
  gitlabMrDiffSpy,
  gitlabMrDiffRefsSpy,
  gitlabCreateMrDiscussionSpy,
  gitlabCreateMrNoteSpy,
} = vi.hoisted(() => ({
  insertSpy: vi.fn(),
  listSpy: vi.fn(),
  updateBodySpy: vi.fn(),
  deleteSpy: vi.fn(),
  markPublishedSpy: vi.fn(),
  ghPrDiffSpy: vi.fn(),
  fetchPrNodeIdSpy: vi.fn(),
  addPullRequestReviewSpy: vi.fn(),
  gitlabMrDiffSpy: vi.fn(),
  gitlabMrDiffRefsSpy: vi.fn(),
  gitlabCreateMrDiscussionSpy: vi.fn(),
  gitlabCreateMrNoteSpy: vi.fn(),
}));

vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

vi.mock('@goodboy/db', () => ({
  insertPrReviewDraft: insertSpy,
  listPrReviewDraftsForSession: listSpy,
  updatePrReviewDraftBody: updateBodySpy,
  deletePrReviewDraft: deleteSpy,
  markPrReviewDraftsPublished: markPublishedSpy,
}));

vi.mock('@goodboy/core/github', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@goodboy/core/github')>()),
  fetchPrNodeId: fetchPrNodeIdSpy,
  addPullRequestReview: addPullRequestReviewSpy,
}));

vi.mock('../../../features/integrations/github/github', () => ({
  ghPrDiff: ghPrDiffSpy,
  tauriGhRunner: { run: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) },
}));

vi.mock('../../../features/integrations/gitlab/client', () => ({
  gitlabMrDiff: gitlabMrDiffSpy,
  gitlabMrDiffRefs: gitlabMrDiffRefsSpy,
  gitlabCreateMrDiscussion: gitlabCreateMrDiscussionSpy,
  gitlabCreateMrNote: gitlabCreateMrNoteSpy,
}));

const WS_ID = 'workspace-1' as WorkspaceId;
const SESSION_ID = 'session-1' as SessionId;
const AGENT_ID = 'agent-1' as AgentId;
const NOW = '2026-07-23T00:00:00.000Z' as IsoDateTime;

const DIFF = [
  'diff --git a/src/a.ts b/src/a.ts',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -1,3 +1,4 @@',
  ' line one',
  '+added line',
  ' line three',
  ' line four',
  '',
].join('\n');

const githubTask: SessionExternalTask = {
  sessionId: SESSION_ID,
  provider: 'github',
  externalId: '42',
  identifier: '#42',
  url: 'https://github.com/acme/web/pull/42',
  title: 'PR',
  createdAt: NOW,
};

const gitlabTask: SessionExternalTask = {
  sessionId: SESSION_ID,
  provider: 'gitlab',
  externalId: '10',
  identifier: '!10',
  url: 'https://gitlab.com/acme/web/-/merge_requests/10',
  title: 'MR',
  createdAt: NOW,
};

const ON_GITHUB = {
  target: { provider: 'github', repo: 'acme/web', prNumber: 42 },
  mountId: null,
} as const;

const ON_GITLAB = {
  target: { provider: 'gitlab', repo: 'acme/web', prNumber: 10 },
  mountId: null,
} as const;

type MakeDraftParams = {
  readonly overrides?: Partial<PrReviewDraft>;
};

const makeDraft = ({ overrides = {} }: MakeDraftParams): PrReviewDraft => ({
  id: 'draft-1',
  sessionId: SESSION_ID,
  provider: 'github',
  repo: 'acme/web',
  prNumber: 42,
  path: 'src/a.ts',
  line: 2,
  startLine: null,
  side: 'new',
  body: 'guard the null case',
  status: 'draft',
  stale: false,
  origin: 'agent',
  createdAt: NOW,
  ...overrides,
});

type Harness = {
  slice: ReturnType<typeof createReviewDraftsSlice>;
  getState: () => AppStore;
  set: SetFn;
};

const buildHarness = (initial: Record<string, unknown>): Harness => {
  let state = {
    reviewDrafts: {},
    sessions: [{ id: SESSION_ID, workspaceId: WS_ID, activeProjectId: 'project-1' }],
    workspaces: [{ id: WS_ID, name: 'ws' }],
    projects: [
      {
        id: 'project-1',
        workspaceId: WS_ID,
        name: 'repo',
        rootPath: '/tmp/repo',
        kind: 'repo',
      },
    ],
    workspaceIntegrations: {},
    workspaceOverrides: {},
    sessionExternalTasks: { [SESSION_ID]: [githubTask] },
    sessionProjectPrs: {},
    sessionGithub: {},
    sessionRequests: {},
    sessionWorktrees: { [SESSION_ID]: ['/tmp/repo/.goodboy/worktrees/review'] },
    sessionBranches: { [SESSION_ID]: 'review' },
    sessionProjectMounts: {
      [SESSION_ID]: [
        {
          projectId: 'project-1',
          mountName: 'repo',
          repoRoot: '/tmp/repo',
          worktreePath: '/tmp/repo/.goodboy/worktrees/review',
          branch: 'review',
        },
      ],
    },
    sessionActiveProject: { [SESSION_ID]: 'project-1' },
    emitNotification: vi.fn(),
    ...initial,
  } as unknown as AppStore;
  const get = () => state;
  const set: SetFn = (p) => {
    const patch = typeof p === 'function' ? p(state) : p;
    state = { ...state, ...patch };
  };
  return { slice: createReviewDraftsSlice({ set, get }), getState: get, set };
};

describe('review-drafts slice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    insertSpy.mockResolvedValue(undefined);
    updateBodySpy.mockResolvedValue(undefined);
    deleteSpy.mockResolvedValue(undefined);
    markPublishedSpy.mockResolvedValue(undefined);
    ghPrDiffSpy.mockResolvedValue(DIFF);
    gitlabMrDiffSpy.mockResolvedValue(DIFF);
    fetchPrNodeIdSpy.mockResolvedValue('PR_node1');
    addPullRequestReviewSpy.mockResolvedValue({ id: 'PRR_1', url: 'u' });
    gitlabMrDiffRefsSpy.mockResolvedValue({ baseSha: 'aaa', headSha: 'bbb', startSha: 'ccc' });
    gitlabCreateMrDiscussionSpy.mockResolvedValue('disc-1');
    gitlabCreateMrNoteSpy.mockResolvedValue(7);
  });

  it('queues agent markers as persisted drafts resolved from the linked PR', async () => {
    const { slice, getState } = buildHarness({});
    await slice.queueAgentReviewComments(SESSION_ID, AGENT_ID, [
      { path: 'src/a.ts', line: 2, startLine: null, side: 'new', body: 'guard the null case' },
      { path: 'src/b.ts', line: 9, startLine: 5, side: 'new', body: 'extract this' },
    ]);
    expect(insertSpy).toHaveBeenCalledTimes(2);
    const drafts = getState().reviewDrafts[SESSION_ID] ?? [];
    expect(drafts).toHaveLength(2);
    expect(drafts[0]?.origin).toBe('agent');
    expect(drafts[0]?.provider).toBe('github');
    expect(drafts[0]?.repo).toBe('acme/web');
    expect(drafts[0]?.prNumber).toBe(42);
    expect(drafts[1]?.startLine).toBe(5);
  });

  it('keeps agent markers as notes when the branch has no pull request', async () => {
    const addDiffComment = vi.fn(async () => undefined);
    const { slice } = buildHarness({
      sessionExternalTasks: {},
      diffComments: {
        [SESSION_ID]: [{ filePath: 'src/a.ts', body: 'guard the null case' }],
      },
      loadDiffComments: vi.fn(async () => undefined),
      addDiffComment,
    });
    await slice.queueAgentReviewComments(SESSION_ID, AGENT_ID, [
      { path: 'src/a.ts', line: 2, startLine: null, side: 'new', body: 'guard the null case' },
      { path: 'src/b.ts', line: 9, startLine: 5, side: 'new', body: 'extract this' },
    ]);
    expect(insertSpy).not.toHaveBeenCalled();
    expect(addDiffComment).toHaveBeenCalledTimes(1);
    expect(addDiffComment).toHaveBeenCalledWith(
      SESSION_ID,
      'src/b.ts',
      'extract this',
      { side: 'new', lineNumber: 5, endLineNumber: 9 },
      { kind: 'agent', agentId: AGENT_ID },
    );
  });

  it('adds, updates, and discards a user draft', async () => {
    const { slice, getState } = buildHarness({});
    const draft = await slice.addReviewDraft({
      sessionId: SESSION_ID,
      target: ON_GITHUB.target,
      path: 'src/a.ts',
      line: 2,
      body: 'first version',
    });
    expect(draft.origin).toBe('user');
    expect(getState().reviewDrafts[SESSION_ID]).toHaveLength(1);

    await slice.updateReviewDraft(draft.id, 'second version');
    expect(updateBodySpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: draft.id, body: 'second version' }),
    );
    expect(getState().reviewDrafts[SESSION_ID]?.[0]?.body).toBe('second version');

    await slice.discardReviewDraft(draft.id);
    expect(deleteSpy).toHaveBeenCalledWith(expect.objectContaining({ id: draft.id }));
    expect(getState().reviewDrafts[SESSION_ID]).toEqual([]);
  });

  it('publishes fresh github drafts as one batched review and marks them published', async () => {
    const drafts = [makeDraft({}), makeDraft({ overrides: { id: 'draft-2', line: 3 } })];
    const { slice, getState } = buildHarness({ reviewDrafts: { [SESSION_ID]: drafts } });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'approve',
      body: 'lgtm',
      ...ON_GITHUB,
    });

    expect(addPullRequestReviewSpy).toHaveBeenCalledTimes(1);
    const [, input] = addPullRequestReviewSpy.mock.calls[0]!;
    expect(input.pullRequestId).toBe('PR_node1');
    expect(input.event).toBe('APPROVE');
    expect(input.body).toBe(`lgtm\n\n*Written by Goodboy*`);
    expect(input.threads).toHaveLength(2);
    expect(input.threads[0]).toEqual(
      expect.objectContaining({ path: 'src/a.ts', line: 2, side: 'RIGHT' }),
    );
    for (const thread of input.threads) {
      expect(thread.body).not.toContain('Written by Goodboy');
    }
    expect(markPublishedSpy).toHaveBeenCalledWith(
      expect.objectContaining({ ids: ['draft-1', 'draft-2'] }),
    );
    expect(result).toEqual({ published: 2, stale: [], failed: [], mismatched: [] });
    expect(getState().reviewDrafts[SESSION_ID]?.map((draft) => draft.status)).toEqual([
      'published',
      'published',
    ]);
  });

  it('sends the review of the press when the workspace changes before its code is there', async () => {
    const { slice, set } = buildHarness({ reviewDrafts: { [SESSION_ID]: [makeDraft({})] } });

    const sending = slice.publishPrReview(SESSION_ID, {
      verdict: 'approve',
      body: 'lgtm',
      ...ON_GITHUB,
    });
    set({ sessions: [], projects: [], sessionProjectMounts: {}, reviewDrafts: {} });

    expect(await sending).toMatchObject({ published: 1, failed: [] });
    expect(ghPrDiffSpy).toHaveBeenCalledWith('acme/web', 42, '/tmp/repo', WS_ID, 'project-1');
    expect(addPullRequestReviewSpy).toHaveBeenCalledTimes(1);
  });

  it('signs only the review summary, never a per line comment', async () => {
    const drafts = [makeDraft({}), makeDraft({ overrides: { id: 'draft-2', line: 3 } })];
    const { slice } = buildHarness({
      reviewDrafts: { [SESSION_ID]: drafts },
      workspaceOverrides: { [WS_ID]: overridesWithAttribution({ attributionFooter: true }) },
    });

    await slice.publishPrReview(SESSION_ID, {
      verdict: 'comment',
      body: 'a few notes',
      ...ON_GITHUB,
    });

    const [, input] = addPullRequestReviewSpy.mock.calls[0]!;
    expect(input.body).toBe(`a few notes\n\n*Written by Goodboy*`);
    expect(input.threads.map((thread: { body: string }) => thread.body)).toEqual([
      'guard the null case',
      'guard the null case',
    ]);
  });

  it('leaves the summary unsigned when the workspace switched attribution off', async () => {
    const drafts = [makeDraft({})];
    const { slice } = buildHarness({
      reviewDrafts: { [SESSION_ID]: drafts },
      workspaceOverrides: { [WS_ID]: overridesWithAttribution({ attributionFooter: false }) },
    });

    await slice.publishPrReview(SESSION_ID, { verdict: 'approve', body: 'lgtm', ...ON_GITHUB });

    expect(addPullRequestReviewSpy.mock.calls[0]?.[1].body).toBe('lgtm');
  });

  it('publishes against the explicit target instead of the first linked task', async () => {
    const secondTask: SessionExternalTask = {
      ...githubTask,
      externalId: '77',
      identifier: '#77',
      url: 'https://github.com/acme/api/pull/77',
    };
    const { slice } = buildHarness({
      sessionExternalTasks: { [SESSION_ID]: [githubTask, secondTask] },
    });

    await slice.publishPrReview(SESSION_ID, {
      verdict: 'approve',
      body: '',
      target: { provider: 'github', repo: 'acme/api', prNumber: 77 },
      mountId: null,
    });

    expect(ghPrDiffSpy.mock.calls[0]?.slice(0, 2)).toEqual(['acme/api', 77]);
    expect(fetchPrNodeIdSpy.mock.calls[0]?.slice(1, 3)).toEqual(['acme/api', 77]);
    expect(addPullRequestReviewSpy.mock.calls[0]?.[1].event).toBe('APPROVE');
  });

  it('excludes stale drafts from the published review and flags them in state', async () => {
    const drafts = [makeDraft({}), makeDraft({ overrides: { id: 'draft-stale', line: 99 } })];
    const { slice, getState } = buildHarness({ reviewDrafts: { [SESSION_ID]: drafts } });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'comment',
      body: '',
      ...ON_GITHUB,
    });

    const [, input] = addPullRequestReviewSpy.mock.calls[0]!;
    expect(input.threads).toHaveLength(1);
    expect(result.published).toBe(1);
    expect(result.stale.map((draft) => draft.id)).toEqual(['draft-stale']);
    const staleDraft = getState().reviewDrafts[SESSION_ID]?.find(
      (draft) => draft.id === 'draft-stale',
    );
    expect(staleDraft?.status).toBe('draft');
    expect(staleDraft?.stale).toBe(true);
  });

  it('files a draft on the pull request it was given, not on the session default', async () => {
    const { slice, getState } = buildHarness({});

    const draft = await slice.addReviewDraft({
      sessionId: SESSION_ID,
      target: { provider: 'github', repo: 'acme/mobile', prNumber: 88 },
      path: 'src/a.ts',
      line: 2,
      body: 'on the other mount',
    });

    expect(draft).toMatchObject({ provider: 'github', repo: 'acme/mobile', prNumber: 88 });
    expect(getState().reviewDrafts[SESSION_ID]?.[0]?.prNumber).toBe(88);
  });

  it('adds a file-level draft with the file-level line and no range', async () => {
    const { slice, getState } = buildHarness({});

    const draft = await slice.addReviewDraft({
      sessionId: SESSION_ID,
      target: ON_GITHUB.target,
      path: 'src/a.ts',
      line: FILE_LEVEL_LINE,
      body: 'split this file',
    });

    expect(draft).toMatchObject({ line: 0, startLine: null, origin: 'user' });
    expect(getState().reviewDrafts[SESSION_ID]).toHaveLength(1);
  });

  it('sends a file-level github draft as a file thread, apart from the line threads', async () => {
    const drafts = [
      makeDraft({}),
      makeDraft({
        overrides: { id: 'draft-file', line: FILE_LEVEL_LINE, body: 'split this file' },
      }),
    ];
    const { slice, getState } = buildHarness({ reviewDrafts: { [SESSION_ID]: drafts } });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'comment',
      body: '',
      ...ON_GITHUB,
    });

    const [, input] = addPullRequestReviewSpy.mock.calls[0]!;
    expect(input.threads).toHaveLength(1);
    expect(input.fileThreads).toEqual([{ path: 'src/a.ts', body: 'split this file' }]);
    expect(result.published).toBe(2);
    expect(getState().reviewDrafts[SESSION_ID]?.map((draft) => draft.status)).toEqual([
      'published',
      'published',
    ]);
  });

  it('flags a file-level draft stale when its file left the pull request', async () => {
    const drafts = [
      makeDraft({ overrides: { id: 'draft-file', line: FILE_LEVEL_LINE, path: 'src/gone.ts' } }),
    ];
    const { slice } = buildHarness({ reviewDrafts: { [SESSION_ID]: drafts } });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'comment',
      body: '',
      ...ON_GITHUB,
    });

    expect(result.stale.map((draft) => draft.id)).toEqual(['draft-file']);
    expect(result.published).toBe(0);
  });

  it('opens a gitlab file discussion without a line for a file-level draft', async () => {
    const drafts = [
      makeDraft({
        overrides: { id: 'draft-file', provider: 'gitlab', prNumber: 10, line: FILE_LEVEL_LINE },
      }),
    ];
    const { slice } = buildHarness({
      reviewDrafts: { [SESSION_ID]: drafts },
      sessionExternalTasks: { [SESSION_ID]: [gitlabTask] },
      workspaceIntegrations: {
        [WS_ID]: [
          {
            id: 'wi-1' as IntegrationBindingId,
            workspaceId: WS_ID,
            provider: 'gitlab',
            credentialId: 'k' as IntegrationCredentialId,
            config: { userName: 'nbro', userId: '1', host: 'https://gitlab.com' },
            createdAt: NOW,
            updatedAt: NOW,
          },
        ],
      },
    });

    await slice.publishPrReview(SESSION_ID, { verdict: 'comment', body: '', ...ON_GITLAB });

    const position = gitlabCreateMrDiscussionSpy.mock.calls[0]?.[5];
    expect(position).toEqual({
      baseSha: 'aaa',
      headSha: 'bbb',
      startSha: 'ccc',
      newPath: 'src/a.ts',
      oldPath: 'src/a.ts',
    });
  });

  it('keeps unpublished drafts on gitlab partial failure and prefixes the summary note', async () => {
    gitlabCreateMrDiscussionSpy
      .mockResolvedValueOnce('disc-1')
      .mockRejectedValueOnce(new Error('position invalid'));
    const drafts = [
      makeDraft({ overrides: { provider: 'gitlab', prNumber: 10 } }),
      makeDraft({ overrides: { id: 'draft-2', line: 3, provider: 'gitlab', prNumber: 10 } }),
    ];
    const { slice, getState } = buildHarness({
      reviewDrafts: { [SESSION_ID]: drafts },
      sessionExternalTasks: { [SESSION_ID]: [gitlabTask] },
      workspaceIntegrations: {
        [WS_ID]: [
          {
            id: 'wi-1' as IntegrationBindingId,
            workspaceId: WS_ID,
            provider: 'gitlab',
            credentialId: 'k' as IntegrationCredentialId,
            config: { userName: 'nbro', userId: '1', host: 'https://gitlab.com' },
            createdAt: NOW,
            updatedAt: NOW,
          },
        ],
      },
    });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'request_changes',
      body: 'overall notes',
      ...ON_GITLAB,
    });

    expect(gitlabCreateMrDiscussionSpy).toHaveBeenCalledTimes(2);
    expect(gitlabCreateMrNoteSpy).toHaveBeenCalledWith(
      WS_ID,
      'https://gitlab.com',
      'acme/web',
      10,
      `Request changes: overall notes\n\n*Written by Goodboy*`,
    );
    expect(result.published).toBe(1);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]?.draft.id).toBe('draft-2');
    expect(result.failed[0]?.error).toContain('position invalid');
    expect(markPublishedSpy).toHaveBeenCalledWith(expect.objectContaining({ ids: ['draft-1'] }));
    expect(getState().reviewDrafts[SESSION_ID]?.map((draft) => draft.status)).toEqual([
      'published',
      'draft',
    ]);
  });

  it('publishes a draft on the request it was written on, even after the session moved on', async () => {
    const otherTask: SessionExternalTask = {
      ...githubTask,
      externalId: '77',
      identifier: '#77',
      url: 'https://github.com/acme/api/pull/77',
    };
    const { slice, getState } = buildHarness({});
    await slice.addReviewDraft({
      sessionId: SESSION_ID,
      target: ON_GITHUB.target,
      path: 'src/a.ts',
      line: 2,
      body: 'written on acme/web',
    });
    const stamped = getState().reviewDrafts[SESSION_ID]?.[0];
    if (stamped === undefined) {
      throw new Error('draft missing');
    }
    const relinked = buildHarness({
      reviewDrafts: { [SESSION_ID]: [stamped] },
      sessionExternalTasks: { [SESSION_ID]: [otherTask] },
    });

    const result = await relinked.slice.publishPrReview(SESSION_ID, {
      verdict: 'comment',
      body: '',
      target: { provider: stamped.provider, repo: stamped.repo, prNumber: stamped.prNumber },
      mountId: null,
    });

    expect(ghPrDiffSpy.mock.calls[0]?.slice(0, 2)).toEqual(['acme/web', 42]);
    expect(fetchPrNodeIdSpy.mock.calls[0]?.slice(1, 3)).toEqual(['acme/web', 42]);
    expect(result.published).toBe(1);
  });

  it('keeps a submission failure from touching the drafts', async () => {
    fetchPrNodeIdSpy.mockRejectedValueOnce(new Error('host refused'));
    const drafts = [makeDraft({}), makeDraft({ overrides: { id: 'draft-2', line: 3 } })];
    const { slice, getState } = buildHarness({ reviewDrafts: { [SESSION_ID]: drafts } });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'approve',
      body: 'lgtm',
      ...ON_GITHUB,
    });

    expect(result.published).toBe(0);
    expect(result.failed.map((failure) => failure.draft.id)).toEqual(['draft-1', 'draft-2']);
    expect(markPublishedSpy).toHaveBeenCalledWith(expect.objectContaining({ ids: [] }));
    expect(getState().reviewDrafts[SESSION_ID]?.map((draft) => draft.status)).toEqual([
      'draft',
      'draft',
    ]);
  });

  it('leaves drafts untouched when the caller publishes against an explicit target that does not match (pr detail panel entry)', async () => {
    const drafts = [makeDraft({}), makeDraft({ overrides: { id: 'draft-2', line: 3 } })];
    const { slice, getState } = buildHarness({
      reviewDrafts: { [SESSION_ID]: drafts },
    });

    const result = await slice.publishPrReview(SESSION_ID, {
      verdict: 'approve',
      body: 'lgtm',
      target: { provider: 'github', repo: 'acme/other', prNumber: 99 },
      mountId: null,
    });

    expect(ghPrDiffSpy.mock.calls[0]?.slice(0, 2)).toEqual(['acme/other', 99]);
    expect(addPullRequestReviewSpy.mock.calls[0]?.[1].threads).toEqual([]);
    expect(result.published).toBe(0);
    expect(result.mismatched.map((draft) => draft.id)).toEqual(['draft-1', 'draft-2']);
    expect(getState().reviewDrafts[SESSION_ID]?.map((draft) => draft.status)).toEqual([
      'draft',
      'draft',
    ]);
  });

  it('loads persisted drafts into state', async () => {
    listSpy.mockResolvedValue([makeDraft({})]);
    const { slice, getState } = buildHarness({});
    await slice.loadReviewDrafts(SESSION_ID);
    expect(listSpy).toHaveBeenCalledWith(expect.objectContaining({ sessionId: SESSION_ID }));
    expect(getState().reviewDrafts[SESSION_ID]).toHaveLength(1);
  });
});
