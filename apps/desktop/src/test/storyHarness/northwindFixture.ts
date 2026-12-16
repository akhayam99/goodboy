import {
  brandId,
  type IsoDateTime,
  type MountId,
  type Project,
  type ProjectScript,
  type ProjectScriptId,
  type Session,
  type SessionMountView,
} from '@goodboy/types';
import { TEST_NOW, aProject, aSession, aWorkspace, anAgent } from '@goodboy/types/testing';
import type { AppStore } from '../../store/store';
import type { SessionGithubState } from '../../store/types';

type IsoParams = {
  readonly value: string;
};

export const isoAt = ({ value }: IsoParams): IsoDateTime => brandId<IsoDateTime>({ value });

type MountParams = {
  readonly id: string;
  readonly session: Session;
  readonly project: Project;
  readonly branch: string;
  readonly repoSlug: string;
};

const aMountView = ({ id, session, project, branch, repoSlug }: MountParams): SessionMountView => ({
  id: brandId<MountId>({ value: id }),
  sessionId: session.id,
  projectId: project.id,
  worktreePath: null,
  lastWorktreePath: null,
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  mountName: project.name,
  repoSlug,
  isAttached: true,
  diskState: 'present',
  revision: 1,
  repoRoot: project.rootPath,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
});

type GithubParams = {
  readonly title: string;
  readonly headBranch: string;
};

export const githubOf = ({ title, headBranch }: GithubParams): SessionGithubState => ({
  pr: {
    number: 318,
    title,
    url: 'https://example.com/northwind/pull/318',
    state: 'open',
    mergeable: true,
    checks: 'success',
    baseBranch: 'main',
    headBranch,
    isDraft: false,
    reviewDecision: null,
    body: '',
    updatedAt: '2026-12-15T11:30:00.000Z',
  },
  linkedIssues: [],
  fetchedAt: null,
  failedAt: null,
  loading: false,
  error: null,
  detail: null,
  detailFetchedAt: null,
  detailLoading: false,
  detailError: null,
});

type ScriptParams = {
  readonly id: string;
  readonly project: Project;
  readonly name: string;
};

const scriptOf = ({ id, project, name }: ScriptParams): ProjectScript => ({
  id: brandId<ProjectScriptId>({ value: id }),
  projectId: project.id,
  name,
  body: `pnpm ${name}`,
  sortOrder: 0,
  createdAt: TEST_NOW,
  updatedAt: TEST_NOW,
});

export const northwindFixture = () => {
  const workspace = aWorkspace({ name: 'Northwind' });
  const base = { workspaceId: workspace.id };
  const ledger = aProject({ ...base, name: 'ledger-core', rootPath: '/tmp/ledger-core' });
  const payments = aProject({ ...base, name: 'payments-api', rootPath: '/tmp/payments-api' });
  const notify = aProject({ ...base, name: 'notify-relay', rootPath: '/tmp/notify-relay' });
  const s1 = aSession({
    ...base,
    goal: 'Fix the rounding drift in the settlement export',
    activeProjectId: ledger.id,
    updatedAt: isoAt({ value: '2026-12-15T10:00:00.000Z' }),
  });
  const s2 = aSession({
    ...base,
    goal: 'Retry webhooks without double credit',
    activeProjectId: payments.id,
    updatedAt: isoAt({ value: '2026-12-15T11:00:00.000Z' }),
  });
  const s3 = aSession({
    ...base,
    goal: 'Check webhook signatures',
    activeProjectId: notify.id,
    updatedAt: isoAt({ value: '2026-12-15T09:00:00.000Z' }),
  });
  const s4 = aSession({
    ...base,
    goal: 'Migrate ledger exports to Parquet',
    activeProjectId: ledger.id,
    archivedAt: isoAt({ value: '2026-12-10T09:00:00.000Z' }),
    updatedAt: isoAt({ value: '2026-12-10T09:00:00.000Z' }),
  });
  const a1 = anAgent({
    sessionId: s1.id,
    kind: 'implementer',
    name: 'Round half to even in exportTotals',
  });
  const a2 = anAgent({ sessionId: s2.id, kind: 'reviewer', name: 'Review the retry guard' });
  const state: Partial<AppStore> = {
    currentWorkspaceId: workspace.id,
    projects: [ledger, payments, notify],
    sessions: [s1, s2, s3, s4],
    currentSessionId: null,
    sessionMounts: {
      [s1.id]: [
        aMountView({
          id: 'mount-s1',
          session: s1,
          project: ledger,
          branch: 'nw/fix-settlement-rounding',
          repoSlug: 'northwind/ledger-core',
        }),
      ],
      [s2.id]: [
        aMountView({
          id: 'mount-s2',
          session: s2,
          project: payments,
          branch: 'nw/webhook-retry',
          repoSlug: 'northwind/payments-api',
        }),
      ],
      [s3.id]: [
        aMountView({
          id: 'mount-s3',
          session: s3,
          project: notify,
          branch: 'nw/webhook-signature',
          repoSlug: 'northwind/notify-relay',
        }),
      ],
    },
    sessionGithub: {
      [s2.id]: githubOf({
        title: 'Retry webhooks without double credit',
        headBranch: 'nw/webhook-retry',
      }),
    },
    sessionPhaseRuns: { [s1.id]: [a1], [s2.id]: [a2] },
    projectScripts: {
      [workspace.id]: [
        scriptOf({ id: 'script-test', project: ledger, name: 'test' }),
        scriptOf({ id: 'script-lint', project: ledger, name: 'lint' }),
        scriptOf({ id: 'script-test-notify', project: notify, name: 'test' }),
        scriptOf({ id: 'script-test-payments', project: payments, name: 'test' }),
      ],
    },
  };
  return { state, workspace, ledger, payments, notify, s1, s2, s3, s4, a1, a2 };
};
