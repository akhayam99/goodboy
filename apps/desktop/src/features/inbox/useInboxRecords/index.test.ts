import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceId } from '@goodboy/types';
import type { GithubIssueGroup } from '../../integrations/github/components/PullRequest/useGithubIssues';
import type { GithubPrGroup } from '../../integrations/github/components/PullRequest/useGithubPrs';
import type { GitlabIssueGroup } from '../../integrations/gitlab/MergeRequest/useGitlabIssues';
import type { GitlabMrGroup } from '../../integrations/gitlab/MergeRequest/useGitlabMrs';
import type { JiraIssueGroup } from '../../integrations/jira/JiraStudio/buildIssueGroups';
import type { LinearIssueGroup } from '../../integrations/linear/LinearStudio/buildIssueGroups';
import type { SentryIssueRow } from '../../integrations/sentry/SentryStudio/useSentryIssues';
import type { BitbucketPrGroup } from '../../integrations/bitbucket/BitbucketStudio/useBitbucketPrs';
import type { BitbucketRepo, BitbucketUser } from '../../integrations/bitbucket/client';
import { aBitbucketPr } from '../../voice/tasks/testing/aBitbucketPr';
import { isForMeRecord } from '../isForMeRecord';

const h = vi.hoisted(() => ({
  integrations: {} as Record<
    string,
    ReadonlyArray<{ provider: string; config?: { accountId?: string } }>
  >,
  github: {
    groups: [] as GithubIssueGroup[],
    loading: false,
    error: null as string | null,
    hasRemote: null as boolean | null,
  },
  githubPrs: { groups: [] as GithubPrGroup[], loading: false, error: null as string | null },
  gitlabIssues: { groups: [] as GitlabIssueGroup[], loading: false, error: null as string | null },
  gitlabMrs: {
    groups: [] as GitlabMrGroup[],
    host: null as string | null,
    loading: false,
    error: null as string | null,
  },
  linear: { groups: [] as LinearIssueGroup[], loading: false, error: null as string | null },
  jira: { groups: [] as JiraIssueGroup[], isLoading: false, error: null as string | null },
  sentry: { rows: [] as SentryIssueRow[], loading: false, error: null as string | null },
  bitbucketRepo: null as BitbucketRepo | null,
  bitbucket: { groups: [] as BitbucketPrGroup[], loading: false, error: null as string | null },
  refetch: {
    github: vi.fn(),
    githubPrs: vi.fn(),
    gitlabIssues: vi.fn(),
    gitlabMrs: vi.fn(),
    linear: vi.fn(),
    jira: vi.fn(),
    sentry: vi.fn(),
    bitbucket: vi.fn(),
  },
  enabled: {} as Record<string, boolean>,
}));

const loadProjectSentryLinks = vi.fn(async () => undefined);
const noteTaskRecords = vi.fn();
const noteToolUseCounts = vi.fn();
const noteTrackerFetch = vi.fn();
const publishInboxRecords = vi.fn();

vi.mock('../../../store', () => ({
  EMPTY_ARRAY: Object.freeze([]),
  useAppStore: <T>(
    selector: (state: {
      workspaceIntegrations: typeof h.integrations;
      projects: ReadonlyArray<never>;
      projectSentryLinks: Record<string, never>;
      loadProjectSentryLinks: typeof loadProjectSentryLinks;
      noteTaskRecords: typeof noteTaskRecords;
      noteToolUseCounts: typeof noteToolUseCounts;
      noteTrackerFetch: typeof noteTrackerFetch;
      publishInboxRecords: typeof publishInboxRecords;
    }) => T,
  ) =>
    selector({
      workspaceIntegrations: h.integrations,
      projects: [],
      projectSentryLinks: {},
      loadProjectSentryLinks,
      noteTaskRecords,
      noteToolUseCounts,
      noteTrackerFetch,
      publishInboxRecords,
    }),
}));

vi.mock('../../integrations/github/components/PullRequest/useGithubIssues', () => ({
  useGithubIssues: (params: { isEnabled: boolean }) => {
    h.enabled.github = params.isEnabled;
    return { ...h.github, refetch: h.refetch.github };
  },
}));

vi.mock('../../integrations/github/components/PullRequest/useGithubPrs', () => ({
  useGithubPrs: (params: { isEnabled: boolean }) => {
    h.enabled.githubPrs = params.isEnabled;
    return { ...h.githubPrs, refetch: h.refetch.githubPrs };
  },
}));

vi.mock('../../integrations/gitlab/MergeRequest/useGitlabIssues', () => ({
  useGitlabIssues: (params: { isEnabled: boolean }) => {
    h.enabled.gitlab = params.isEnabled;
    return { ...h.gitlabIssues, refetch: h.refetch.gitlabIssues };
  },
}));

vi.mock('../../integrations/gitlab/MergeRequest/useGitlabMrs', () => ({
  useGitlabMrs: (params: { isEnabled: boolean }) => {
    h.enabled.gitlabMrs = params.isEnabled;
    return { ...h.gitlabMrs, refetch: h.refetch.gitlabMrs };
  },
}));

vi.mock('../../integrations/jira/JiraStudio/useJiraIssues', () => ({
  useJiraIssues: (params: { isEnabled: boolean }) => {
    h.enabled.jira = params.isEnabled;
    return { ...h.jira, refetch: h.refetch.jira };
  },
}));

vi.mock('../../integrations/linear/LinearStudio/useLinearIssues', () => ({
  useLinearIssues: (workspaceId: WorkspaceId, isEnabled: boolean) => {
    h.enabled.linear = isEnabled;
    return { ...h.linear, refetch: h.refetch.linear };
  },
}));

vi.mock('../../integrations/sentry/SentryStudio/useSentryIssues', () => ({
  useSentryIssues: (workspaceId: WorkspaceId, isEnabled: boolean) => {
    h.enabled.sentry = isEnabled;
    return { ...h.sentry, refetch: h.refetch.sentry };
  },
}));

vi.mock('../../integrations/bitbucket/useWorkspaceBitbucketRepo', () => ({
  useWorkspaceBitbucketRepo: (params: { isEnabled: boolean }) => {
    h.enabled.bitbucket = params.isEnabled;
    return h.bitbucketRepo;
  },
}));

vi.mock('../../integrations/bitbucket/BitbucketStudio/useBitbucketPrs', () => ({
  useBitbucketPrs: () => ({ ...h.bitbucket, refetch: h.refetch.bitbucket }),
}));

const { useInboxRecords } = await import('./index');

const workspaceId = 'workspace-1' as WorkspaceId;

type UserParams = {
  readonly accountId: string;
};

const bitbucketUserOf = ({ accountId }: UserParams): BitbucketUser => ({
  uuid: `{${accountId}}`,
  accountId,
  nickname: accountId,
  displayName: accountId,
  avatarUrl: null,
});

const githubGroups = (updatedAt: string): GithubIssueGroup[] => [
  {
    key: 'open',
    label: 'Open',
    rows: [
      {
        issue: {
          number: 1,
          title: 'github item',
          body: '',
          url: 'https://github.com/goodboy/goodboy/issues/1',
          state: 'OPEN',
          labels: [],
          updatedAt,
        },
        sessionId: null,
      },
    ],
  },
];

const jiraGroups = (updatedAt: string): JiraIssueGroup[] => [
  {
    key: 'new',
    label: 'To do',
    rows: [
      {
        issue: {
          id: 'jira-1',
          key: 'GBY-1',
          summary: 'jira item',
          description: '',
          status: 'To Do',
          statusCategory: 'new',
          issueType: 'Task',
          priority: null,
          assignee: null,
          reporter: null,
          labels: [],
          created: updatedAt,
          updated: updatedAt,
          url: 'https://goodboy.atlassian.net/browse/GBY-1',
        },
        sessionId: null,
      },
    ],
  },
];

beforeEach(() => {
  h.integrations = {};
  h.github = { groups: [], loading: false, error: null, hasRemote: null };
  h.githubPrs = { groups: [], loading: false, error: null };
  h.gitlabIssues = { groups: [], loading: false, error: null };
  h.gitlabMrs = { groups: [], host: null, loading: false, error: null };
  h.linear = { groups: [], loading: false, error: null };
  h.jira = { groups: [], isLoading: false, error: null };
  h.sentry = { rows: [], loading: false, error: null };
  h.bitbucketRepo = null;
  h.bitbucket = { groups: [], loading: false, error: null };
  h.enabled = {};
  for (const spy of Object.values(h.refetch)) {
    spy.mockReset();
  }
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useInboxRecords', () => {
  it('aggregates and sorts records newest first across providers', () => {
    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.jira = { groups: jiraGroups('2026-08-03T10:00:00Z'), isLoading: false, error: null };

    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(result.current.records.map((record) => record.provider)).toEqual(['jira', 'github']);
  });

  it('publishes the records it shows for the workspace it was asked about', () => {
    h.jira = { groups: jiraGroups('2026-08-03T10:00:00Z'), isLoading: false, error: null };

    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(publishInboxRecords).toHaveBeenLastCalledWith({
      workspaceId,
      records: result.current.records,
    });
  });

  it('notes every loaded record for the arrivals ledger, with who it is for', () => {
    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.jira = { groups: jiraGroups('2026-08-03T10:00:00Z'), isLoading: false, error: null };

    renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(noteTaskRecords).toHaveBeenCalledWith({
      workspaceId,
      isLoading: false,
      failed: [],
      records: [
        { key: expect.stringContaining('jira'), isForMe: false, row: expect.any(Object) },
        { key: expect.stringContaining('github'), isForMe: true, row: expect.any(Object) },
      ],
    });
  });

  it('puts a finished read in the store with its time, and nothing for a read that failed', () => {
    h.github = { groups: [], loading: true, error: null, hasRemote: true };
    h.jira = { groups: [], isLoading: true, error: null };
    const { rerender } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));
    expect(noteTrackerFetch).not.toHaveBeenCalled();

    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.jira = { groups: [], isLoading: false, error: 'offline' };
    rerender();

    expect(noteTrackerFetch).toHaveBeenCalledTimes(1);
    expect(noteTrackerFetch).toHaveBeenCalledWith({
      workspaceId,
      provider: 'github',
      records: [expect.objectContaining({ provider: 'github' })],
      fetchedAt: expect.any(Number),
    });
  });

  it('notes the connected trackers whose read failed, and none that are not connected', () => {
    h.integrations = { 'workspace-1': [{ provider: 'linear' }, { provider: 'jira' }] };
    h.linear = { groups: [], loading: false, error: 'offline' };
    h.sentry = { rows: [], loading: false, error: 'not connected' };

    renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(noteTaskRecords).toHaveBeenCalledWith(expect.objectContaining({ failed: ['linear'] }));
  });

  it('notes the open count of each settled tool for the Connections page', () => {
    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };

    renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(noteToolUseCounts).toHaveBeenLastCalledWith({
      workspaceId,
      counts: expect.objectContaining({ github: expect.objectContaining({ issues: 1 }) }),
    });
  });

  it('orders a Jira offset and a GitHub Z by the real instant', () => {
    h.github = {
      groups: githubGroups('2026-09-29T09:00:00.000Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.jira = {
      groups: jiraGroups('2026-09-29T10:30:00.000+0200'),
      isLoading: false,
      error: null,
    };

    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(result.current.records.map((record) => record.provider)).toEqual(['github', 'jira']);
  });

  it('keeps github enabled without a workspace integration and gates the rest on it', () => {
    h.integrations = { 'workspace-1': [{ provider: 'linear' }] };

    renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(h.enabled.github).toBe(true);
    expect(h.enabled.githubPrs).toBe(true);
    expect(h.enabled.linear).toBe(true);
    expect(h.enabled.jira).toBe(false);
    expect(h.enabled.gitlab).toBe(false);
    expect(h.enabled.gitlabMrs).toBe(false);
    expect(h.enabled.sentry).toBe(false);
    expect(h.enabled.bitbucket).toBe(false);
  });

  it('counts the Bitbucket pull requests you wrote or review as yours, and no other', () => {
    const robin = bitbucketUserOf({ accountId: 'robin' });
    const dana = bitbucketUserOf({ accountId: 'dana' });
    h.bitbucket = {
      groups: [
        {
          key: 'Open',
          label: 'Open',
          rows: [
            aBitbucketPr({ id: 1, title: 'Round the payouts', author: robin }),
            aBitbucketPr({ id: 2, title: 'Export the ledger', author: dana, reviewers: [robin] }),
            aBitbucketPr({ id: 3, title: 'Retry the relay', author: dana }),
          ],
        },
      ],
      loading: false,
      error: null,
    };
    const mine = () =>
      renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }))
        .result.current.records.filter((record) => isForMeRecord({ record, isStarred: false }))
        .map((record) => record.identifier)
        .sort();

    h.integrations = {
      'workspace-1': [{ provider: 'bitbucket', config: { accountId: 'robin' } }],
    };
    expect(mine()).toEqual(['#1', '#2']);

    h.integrations = { 'workspace-1': [{ provider: 'bitbucket', config: {} }] };
    expect(mine()).toEqual([]);
  });

  it('counts github as connected only once a remote is found', () => {
    h.integrations = { 'workspace-1': [{ provider: 'linear' }] };
    h.github = { groups: [], loading: false, error: null, hasRemote: false };

    const { result, rerender } = renderHook(() =>
      useInboxRecords({ workspaceId, rootPath: '/repo' }),
    );
    expect(result.current.connected).toEqual(['linear']);

    h.github = { groups: [], loading: false, error: null, hasRemote: true };
    rerender();
    expect(result.current.connected).toEqual(['github', 'linear']);
  });

  it('isolates a failing provider so the rest of the inbox still renders', () => {
    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.jira = { groups: [], isLoading: false, error: 'Jira request failed' };

    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(result.current.records).toHaveLength(1);
    expect(result.current.records[0]?.provider).toBe('github');
    expect(result.current.errors.jira).toBe('Jira request failed');
    expect(result.current.errors.github).toBeNull();
  });

  it('fans refetch out to every underlying provider hook', () => {
    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    result.current.refetch();

    expect(h.refetch.github).toHaveBeenCalledOnce();
    expect(h.refetch.githubPrs).toHaveBeenCalledOnce();
    expect(h.refetch.gitlabIssues).toHaveBeenCalledOnce();
    expect(h.refetch.gitlabMrs).toHaveBeenCalledOnce();
    expect(h.refetch.linear).toHaveBeenCalledOnce();
    expect(h.refetch.jira).toHaveBeenCalledOnce();
    expect(h.refetch.sentry).toHaveBeenCalledOnce();
    expect(h.refetch.bitbucket).toHaveBeenCalledOnce();
  });

  it('reports loading while any provider is still loading', () => {
    h.sentry = { rows: [], loading: true, error: null };

    const { result } = renderHook(() => useInboxRecords({ workspaceId, rootPath: '/repo' }));

    expect(result.current.isLoading).toBe(true);
  });

  it('merges github pull requests next to issues and surfaces their errors', () => {
    h.github = {
      groups: githubGroups('2026-08-01T10:00:00Z'),
      loading: false,
      error: null,
      hasRemote: true,
    };
    h.githubPrs = {
      groups: [
        {
          key: 'review-requested',
          label: 'Review requested',
          rows: [
            {
              role: 'review-requested',
              sessionId: null,
              pr: {
                number: 12,
                title: 'Retry ledger sync',
                url: 'https://github.com/harborline/ledger-core/pull/12',
                state: 'open',
                mergeable: true,
                checks: null,
                baseBranch: 'main',
                headBranch: 'retry-sync',
                isDraft: false,
                reviewDecision: null,
                body: '',
                updatedAt: '2026-08-02T10:00:00Z',
              },
            },
          ],
        },
      ],
      loading: true,
      error: null,
    };

    const { result, rerender } = renderHook(() =>
      useInboxRecords({ workspaceId, rootPath: '/repo' }),
    );

    expect(result.current.records.map((record) => record.key)).toEqual([
      'github:pr:12',
      'github:issue:1',
    ]);
    expect(result.current.loading.github).toBe(true);

    h.githubPrs = { groups: [], loading: false, error: 'gh pr list failed' };
    rerender();
    expect(result.current.errors.github).toBe('gh pr list failed');
  });
});
