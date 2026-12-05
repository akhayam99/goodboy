import { brandId } from '@goodboy/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useContext, useEffect } from 'react';
import type {
  Agent,
  AgentId,
  Session,
  SessionId,
  StepId,
  WorkflowId,
  WorkflowRunId,
  WorkspaceId,
} from '@goodboy/types';
import { aSession, aWorkflowRun, anAgent } from '@goodboy/types/testing';
import type { LensKind } from '../../../../store';

type Store = {
  sessions: ReadonlyArray<Session>;
  currentSessionId: string | null;
  workspaces: ReadonlyArray<{ id: string; rootPath: string; kind: string }>;
  projects: ReadonlyArray<{ id: string; workspaceId: string; name: string; kind: string }>;
  activeLens: Record<string, LensKind | null>;
  selectedAgentId: Record<string, string>;
  sessionWorktrees: Record<string, ReadonlyArray<string>>;
  sessionBranches: Record<string, string>;
  sessionProjectMounts: Record<string, ReadonlyArray<never>>;
  sessionActiveProject: Record<string, string>;
  artifactConversationAgentId: Record<string, string | null>;
  sessionPhaseRuns: Record<string, ReadonlyArray<Agent>>;
  sessionPlans: Record<string, ReadonlyArray<unknown>>;
  sessionArtifacts: Record<string, ReadonlyArray<unknown>>;
  focusedArtifactId: Record<string, string | null>;
  sessionTelemetry: Record<string, ReadonlyArray<never>>;
  messages: Record<string, ReadonlyArray<never>>;
  agentRunHistory: Record<string, ReadonlyArray<never>>;
  focusedWorkflowRunId: Record<string, string | null>;
  phaseTemplates: Record<string, ReadonlyArray<unknown>>;
  sessionWorkflows: Record<string, ReadonlyArray<unknown>>;
  artifactCreation: Record<string, { readonly kind: string } | null>;
  focusedGithubIssueNumber: Record<string, number | null>;
  sessionExternalTasks: Record<string, ReadonlyArray<unknown>>;
  sessionGithub: Record<string, unknown>;
  sessionRequests: Record<string, unknown>;
  agentTurnState: Record<string, unknown>;
  agentKindOverride: Record<string, unknown>;
  sessionLoading: Record<string, { agents: boolean; plans: boolean }>;
  pullRequestModes: Record<string, string>;
  setPullRequestMode: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.fn>;
  up: ReturnType<typeof vi.fn>;
  setFocusedWorkflowRun: ReturnType<typeof vi.fn>;
  reconcileSessionBranch: ReturnType<typeof vi.fn>;
  loadPhaseRunsForSession: ReturnType<typeof vi.fn>;
  loadSessionPlans: ReturnType<typeof vi.fn>;
};

type PaneShellMockProps = {
  readonly title?: string;
  readonly header?: React.ReactNode;
  readonly meta?: React.ReactNode;
  readonly children: React.ReactNode;
};

const { store, hooks } = vi.hoisted(() => {
  const store: Store = {
    ...{
      sessions: new Array<Session>(),
      currentSessionId: null,
      workspaces: [{ id: 'workspace-1', rootPath: '/repo', kind: 'repo' }],
      projects: [],
      activeLens: {},
      selectedAgentId: {},
      sessionWorktrees: {},
      sessionBranches: {},
      sessionProjectMounts: {},
      sessionActiveProject: {},
      artifactConversationAgentId: {},
      sessionPhaseRuns: {},
      sessionPlans: {},
      sessionArtifacts: {},
      focusedArtifactId: {},
      sessionTelemetry: {},
      messages: {},
      agentRunHistory: {},
      focusedWorkflowRunId: {},
      phaseTemplates: {},
      sessionWorkflows: {},
      artifactCreation: {},
      focusedGithubIssueNumber: {},
      sessionExternalTasks: {},
      sessionGithub: {},
      sessionRequests: {},
      agentTurnState: {},
      agentKindOverride: {},
      sessionLoading: {},
      resolveAgentReturn: {},
      navigation: {},
      pullRequestModes: {},
      appStudio: null,
      closeAsk: vi.fn(),
      setPullRequestMode: vi.fn(),
      navigate: vi.fn(),
      up: vi.fn(),
      loadAgentTranscript: vi.fn(async () => undefined),
      returnFromResolveAgent: vi.fn(),
      setFocusedWorkflowRun: vi.fn(),
      reconcileSessionBranch: vi.fn(async () => undefined),
      loadPhaseRunsForSession: vi.fn(async () => undefined),
      loadSessionPlans: vi.fn(async () => undefined),
    },
  };
  const hooks = {
    openQuestions: new Array<{ readonly createdByAgentId?: string }>(),
    answeredQuestions: new Array<{ readonly createdByAgentId?: string }>(),
    agentsLaneMounts: 0,
    agentsLaneUnmounts: 0,
    escapeLadder: vi.fn(),
  };
  return { store, hooks };
});

vi.mock('../../escapeLadder', () => ({ escapeLadder: hooks.escapeLadder }));

vi.mock('../../../resolve/hooks/useResolveQueueRows', () => ({
  useResolveQueueRows: () => [],
}));

vi.mock('../../../../store', async () => ({
  ...(await import('../../../../store/slices/navigation/place')),
  EMPTY_ARRAY: Object.freeze([]),
  agentHasUnread: (agent: Agent, isCurrentlyViewed: boolean) =>
    !isCurrentlyViewed &&
    agent.status !== 'skipped' &&
    agent.lastFinishedAt != null &&
    (agent.lastViewedAt == null || agent.lastFinishedAt > agent.lastViewedAt),
  useAppStore: Object.assign(<T,>(selector: (state: Store) => T) => selector(store), {
    getState: () => store,
    subscribe: () => () => undefined,
  }),
  useIsSessionCollectionLoaded: ({
    sessionId,
    collection,
  }: {
    readonly sessionId: string;
    readonly collection: string;
  }) => {
    const records: Record<string, Record<string, ReadonlyArray<unknown>>> = {
      agents: store.sessionPhaseRuns,
      plans: store.sessionPlans,
      workflows: store.sessionWorkflows,
      externalTasks: store.sessionExternalTasks,
    };
    return records[collection]?.[sessionId] !== undefined;
  },
  useFilesTouched: () => ({ paths: [], count: 0, additions: 0, deletions: 0 }),
  useSessionLastTurnFinishedAt: () => null,
  useSessionPlans: () => [],
  useSessionOpenQuestions: () => hooks.openQuestions,
  useSessionAnsweredQuestions: () => hooks.answeredQuestions,
}));

vi.mock('@goodboy/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@goodboy/ui')>();
  return {
    ...actual,
    Divider: ({ orientation }: { orientation?: string }) => (
      <div data-testid="divider" data-orientation={orientation ?? 'horizontal'} />
    ),
    ScrollFade: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    PaneShell: ({ title, header, meta, children }: PaneShellMockProps) => (
      <div>
        {header ?? <h1>{title}</h1>}
        <div data-testid="pane-tabs">{useContext(actual.PaneTabsContext)}</div>
        <div data-testid="pane-actions">{useContext(actual.PaneActionsContext)}</div>
        {meta != null && title != null ? (
          <span data-testid={`pane-meta-${title.toLowerCase()}`}>{meta}</span>
        ) : null}
        {children}
      </div>
    ),
  };
});

vi.mock('../AgentDetailPane', () => ({
  AgentDetailPane: ({ agent }: { agent: Agent }) => (
    <div>
      <div data-testid="agent-detail-pane">{agent.id}</div>
    </div>
  ),
}));
vi.mock('../../../artifacts/components/ArtifactStudio', () => ({ ArtifactStudio: () => null }));
vi.mock('../../../worktree/worktree', () => ({ worktreeStatus: vi.fn() }));
vi.mock('./parts/WorkflowsPane', () => ({
  WorkflowsPane: ({ session }: { session: Session }) => {
    useEffect(() => {
      hooks.agentsLaneMounts += 1;
      return () => {
        hooks.agentsLaneUnmounts += 1;
      };
    }, []);
    return (
      <div data-testid="agents-lane">
        {(store.sessionPhaseRuns[session.id] ?? []).map((agent) => (
          <button key={agent.id} type="button" aria-label={`open ${agent.id}`} />
        ))}
      </div>
    );
  },
}));
vi.mock('../SessionOverviewPane', async () => {
  const { PaneShell } = await import('@goodboy/ui');
  return {
    SessionOverviewPane: () => (
      <PaneShell title="Overview">
        <div role="region" aria-label="Session overview" />
      </PaneShell>
    ),
  };
});
vi.mock('../../../branch/components/BranchPage', async () => {
  const { useStudioBand } =
    await import('../../../../shared/components/StudioShell/studioBandContext');
  const { PaneShell } = await import('@goodboy/ui');
  return {
    BranchPage: () => (
      <PaneShell title="Branch">
        <div data-testid="branch-page">{useStudioBand()}</div>
      </PaneShell>
    ),
  };
});
vi.mock('../../../bootstrap/FirstLapBanner', () => ({ FirstLapBanner: () => null }));
vi.mock('./parts/QuestionsPane', () => ({ QuestionsPane: () => null }));
vi.mock('./parts/FilesPane', () => ({ FilesPane: () => null }));
vi.mock('./parts/IntegrationPane', () => ({
  IntegrationPane: ({ provider }: { provider: string }) => (
    <div data-testid="integration-pane">{provider}</div>
  ),
}));
vi.mock('./parts/IntegrationPane/GithubTaskDetail', () => ({
  GithubTaskDetail: ({ issueNumber }: { issueNumber: number }) => (
    <div data-testid="github-task-detail">{issueNumber}</div>
  ),
}));
vi.mock('../SessionOverviewPane/LinkIssueAction', () => ({
  LinkIssueAction: ({ initialSource }: { initialSource?: string }) => (
    <button type="button" data-testid="link-work-action">
      {`Link work from ${initialSource ?? 'any tracker'}`}
    </button>
  ),
}));
import { SessionWorkspace } from './index';
import { SessionHeadContext } from '../../sessionHeadContext';

const trailBands = (): number => document.querySelectorAll('[data-slot="trail-bar"]').length;

const SESSION_ID = brandId<SessionId>({ value: 'session-1' });
const selectedAgent = anAgent({
  id: brandId<AgentId>({ value: 'agent-1' }),
  sessionId: SESSION_ID,
  name: 'Selected agent',
  status: 'running',
  stepId: brandId<StepId>({ value: 'step-1' }),
  workflowRunId: brandId<WorkflowRunId>({ value: 'run-1' }),
});
const session = aSession({
  id: SESSION_ID,
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-1' }),
});

beforeEach(() => {
  store.sessions = [session];
  store.activeLens = { [SESSION_ID]: 'workflows' };
  store.selectedAgentId = { [SESSION_ID]: selectedAgent.id };
  store.sessionWorktrees = {};
  store.sessionBranches = {};
  store.sessionProjectMounts = {};
  store.sessionActiveProject = {};
  store.sessionPhaseRuns = { [SESSION_ID]: [selectedAgent] };
  store.sessionPlans = { [SESSION_ID]: [] };
  store.focusedWorkflowRunId = {};
  store.phaseTemplates = {};
  store.sessionWorkflows = {};
  store.artifactCreation = {};
  store.focusedGithubIssueNumber = {};
  store.sessionExternalTasks = {};
  store.sessionGithub = {};
  store.sessionRequests = {};
  store.agentTurnState = {};
  store.agentKindOverride = {};
  store.sessionLoading = {};
  store.currentSessionId = null;
  store.navigate.mockReset();
  store.up.mockReset();
  hooks.escapeLadder.mockReset();
  store.loadPhaseRunsForSession.mockClear();
  store.loadSessionPlans.mockClear();
  hooks.openQuestions = [];
  hooks.answeredQuestions = [];
  hooks.agentsLaneMounts = 0;
  hooks.agentsLaneUnmounts = 0;
});

afterEach(cleanup);

describe('SessionWorkspace agent overlay', () => {
  it('gives a workflow agent no trail band and no second ladder', async () => {
    store.activeLens = { [SESSION_ID]: 'workflows' };
    render(<SessionWorkspace session={session} />);
    expect(trailBands()).toBe(0);
    expect(screen.queryByRole('navigation', { name: 'Workflow breadcrumb' })).toBeNull();
    screen.getByTestId('agent-detail-pane');
    screen.getByTestId('agents-lane');
    expect(screen.queryByRole('separator', { name: 'Resize agent inspector' })).toBeNull();
  });

  it('keeps the workflow agent surface full-width when an ad-hoc agent is selected', async () => {
    const adHocAgent = anAgent({
      ...selectedAgent,
      stepId: undefined,
      workflowRunId: undefined,
    });
    store.activeLens = { [SESSION_ID]: 'workflows' };
    store.selectedAgentId = { [SESSION_ID]: adHocAgent.id };
    store.sessionPhaseRuns = { [SESSION_ID]: [adHocAgent] };

    render(<SessionWorkspace session={session} />);

    screen.getByTestId('agent-detail-pane');
    expect(screen.queryByRole('separator', { name: 'Resize workflow step inspector' })).toBeNull();
    expect(screen.queryByRole('separator', { name: 'Resize agent inspector' })).toBeNull();
  });

  it('shows a standalone resolver in the overlay', async () => {
    const standaloneResolver = anAgent({
      ...selectedAgent,
      id: brandId<AgentId>({ value: 'resolver-1' }),
      name: 'Standalone resolver',
      kind: 'resolver',
      stepId: undefined,
      workflowRunId: undefined,
    });
    store.activeLens = { [SESSION_ID]: 'review' };
    store.selectedAgentId = { [SESSION_ID]: standaloneResolver.id };
    store.sessionPhaseRuns = { [SESSION_ID]: [standaloneResolver] };

    render(<SessionWorkspace session={session} />);

    expect(screen.getByTestId('agent-detail-pane').textContent).toBe('resolver-1');
    expect(trailBands()).toBe(0);
  });

  it('does not show workflow linkage outside the workflows lens', async () => {
    const linkedAgent = anAgent({
      ...selectedAgent,
      stepId: undefined,
      workflowRunId: brandId<WorkflowRunId>({ value: 'run-1' }),
    });
    store.selectedAgentId = { [SESSION_ID]: linkedAgent.id };
    store.sessionPhaseRuns = { [SESSION_ID]: [linkedAgent] };
    store.phaseTemplates = {
      'workspace-1': [
        {
          id: 'workflow-1',
          name: 'Release flow',
          steps: [],
        },
      ],
    };
    const workflowSession = aSession({
      ...session,
      workflowRuns: [
        aWorkflowRun({
          id: brandId<WorkflowRunId>({ value: 'run-1' }),
          workflowId: brandId<WorkflowId>({ value: 'workflow-1' }),
          autoRun: true,
        }),
      ],
    });

    render(<SessionWorkspace session={workflowSession} />);

    expect(screen.queryByText('Part of')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Release flow' })).toBeNull();
  });

  it('shows the selected resolver in the overlay without an inspector rail', async () => {
    const standaloneResolver = anAgent({
      ...selectedAgent,
      id: brandId<AgentId>({ value: 'resolver-1' }),
      name: 'Markerless resolver',
      kind: 'resolver',
      status: 'completed',
      stepId: undefined,
      workflowRunId: undefined,
      sourceThreadId: 'thread-1',
    });
    store.activeLens = { [SESSION_ID]: 'review' };
    store.selectedAgentId = { [SESSION_ID]: standaloneResolver.id };
    store.sessionPhaseRuns = { [SESSION_ID]: [standaloneResolver] };

    render(<SessionWorkspace session={session} />);

    expect(screen.getByTestId('agent-detail-pane').textContent).toBe('resolver-1');
    expect(screen.queryByTestId('agent-inspector')).toBeNull();
  });

  it('gives the agents-home overlay the detail pane instead of an inspector rail', async () => {
    const standaloneAgent = anAgent({
      ...selectedAgent,
      stepId: undefined,
      workflowRunId: undefined,
    });
    store.sessionPhaseRuns = { [SESSION_ID]: [standaloneAgent] };
    render(<SessionWorkspace session={session} />);
    expect(screen.queryByRole('separator', { name: 'resize agent list' })).toBeNull();
    screen.getByTestId('agents-lane');
    expect(screen.getByTestId('agent-detail-pane').textContent).toBe(standaloneAgent.id);
    expect(screen.queryByTestId('agent-inspector')).toBeNull();
    expect(screen.queryByRole('separator', { name: 'Resize agent inspector' })).toBeNull();
    expect(screen.queryByRole('separator', { name: 'Resize inspector panel' })).toBeNull();
  });

  it('shows the lens skeleton until the Branch page chunk has loaded', async () => {
    store.activeLens = { [SESSION_ID]: 'branch' };
    store.selectedAgentId = {};

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    render(<SessionWorkspace session={session} />);

    expect(screen.queryByRole('status', { name: 'Loading branch' })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    screen.getByRole('status', { name: 'Loading branch' });
    vi.useRealTimers();
    await screen.findByTestId('branch-page');
    expect(screen.queryByRole('status', { name: 'Loading branch' })).toBeNull();
  });

  it('mounts the Branch page for the branch lens', async () => {
    store.activeLens = { [SESSION_ID]: 'branch' };
    store.selectedAgentId = {};

    render(<SessionWorkspace session={session} />);

    await screen.findByTestId('branch-page');
  });
});

describe('SessionWorkspace code host routing', () => {
  it('mounts the Branch page for a GitLab session', async () => {
    store.sessionRequests = { [SESSION_ID]: { kind: 'gitlab', mr: { iid: 7 } } };
    store.activeLens = { [SESSION_ID]: 'branch' };
    store.selectedAgentId = {};

    render(<SessionWorkspace session={session} />);

    await screen.findByTestId('branch-page');
  });

  it('mounts the Branch page for a Bitbucket session', async () => {
    store.sessionRequests = { [SESSION_ID]: { kind: 'bitbucket', pr: { id: 42 } } };
    store.activeLens = { [SESSION_ID]: 'branch' };
    store.selectedAgentId = {};

    render(<SessionWorkspace session={session} />);

    await screen.findByTestId('branch-page');
  });
});

describe('SessionWorkspace agents lens', () => {
  it('renders the agents lens without an inspector rail', async () => {
    const standalone = anAgent({
      ...selectedAgent,
      id: brandId<AgentId>({ value: 'agent-standalone' }),
      stepId: undefined,
      workflowRunId: undefined,
    });
    store.selectedAgentId = {};
    store.sessionPhaseRuns = { [SESSION_ID]: [standalone] };

    render(<SessionWorkspace session={session} />);

    screen.getByTestId('agents-lane');
    expect(screen.queryByRole('separator', { name: 'Resize inspector panel' })).toBeNull();
    expect(screen.queryByTestId('agent-inspector')).toBeNull();
  });
});

describe('SessionWorkspace pane metadata', () => {
  it('draws no status subtitle under Agents, the rows and the Completed group say it', async () => {
    store.activeLens = { [SESSION_ID]: 'workflows' };
    store.selectedAgentId = {};
    store.sessionPhaseRuns = {
      [SESSION_ID]: [
        { ...selectedAgent, stepId: undefined, workflowRunId: undefined },
        anAgent({
          ...selectedAgent,
          id: brandId<AgentId>({ value: 'agent-2' }),
          name: 'Done agent',
          status: 'completed',
          stepId: undefined,
          workflowRunId: undefined,
        }),
        anAgent({
          ...selectedAgent,
          id: brandId<AgentId>({ value: 'agent-3' }),
          name: 'Failed agent',
          status: 'failed',
          stepId: undefined,
          workflowRunId: undefined,
        }),
      ],
    };

    render(<SessionWorkspace session={session} />);

    expect(screen.queryByTestId('pane-meta-agents')).toBeNull();
    expect(screen.queryByText(/\d+ running, \d+ done/)).toBeNull();
  });
});

describe('SessionWorkspace overview layout', () => {
  it('leaves no scope strip between the crumb bar and the lens', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};

    render(<SessionWorkspace session={session} />);

    expect(screen.queryByTestId('repo-scope-bar')).toBeNull();
  });
});

describe('SessionWorkspace page header', () => {
  it('draws no trail band on any page: the path is the sidebar back row', async () => {
    store.selectedAgentId = {};
    store.activeLens = { [SESSION_ID]: null };
    const view = render(<SessionWorkspace session={session} />);
    expect(trailBands()).toBe(0);

    store.activeLens = { [SESSION_ID]: 'branch' };
    view.rerender(<SessionWorkspace session={session} />);
    expect(trailBands()).toBe(0);
    expect((await screen.findByTestId('branch-page')).textContent).toBe('');

    store.activeLens = { [SESSION_ID]: 'workflows' };
    store.selectedAgentId = { [SESSION_ID]: selectedAgent.id };
    view.rerender(<SessionWorkspace session={session} />);
    expect(trailBands()).toBe(0);
  });

  it('shows the loading state while the selected agent has not loaded yet', async () => {
    store.activeLens = { [SESSION_ID]: 'workflows' };
    store.selectedAgentId = { [SESSION_ID]: 'agent-not-loaded' };
    store.sessionPhaseRuns = {};

    render(<SessionWorkspace session={session} />);

    screen.getByRole('status', { name: 'Loading' });
    expect(screen.queryByTestId('agent-detail-pane')).toBeNull();
  });

  it('names a selected agent the loaded session no longer has', async () => {
    store.activeLens = { [SESSION_ID]: 'workflows' };
    store.selectedAgentId = { [SESSION_ID]: 'agent-gone' };
    store.sessionPhaseRuns = { [SESSION_ID]: [] };

    render(<SessionWorkspace session={session} />);

    screen.getByText('This agent is no longer in this session');
    expect(screen.queryByTestId('agent-detail-pane')).toBeNull();
  });

  it('does not unmount the ancestor lens when a child is selected', async () => {
    store.selectedAgentId = {};
    const view = render(<SessionWorkspace session={session} />);

    expect(hooks.agentsLaneMounts).toBe(1);

    store.selectedAgentId = { [SESSION_ID]: selectedAgent.id };
    view.rerender(<SessionWorkspace session={session} />);

    expect(hooks.agentsLaneMounts).toBe(1);
    expect(hooks.agentsLaneUnmounts).toBe(0);
    screen.getByTestId('agent-detail-pane');
  });

  it('hands Escape to the one session ladder only while the session is shown', async () => {
    render(<SessionWorkspace session={session} />);
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(hooks.escapeLadder).not.toHaveBeenCalled();
    cleanup();

    store.currentSessionId = SESSION_ID;
    render(<SessionWorkspace session={session} />);
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(hooks.escapeLadder).toHaveBeenCalledTimes(1);
    expect(store.up).not.toHaveBeenCalled();
  });

  it('draws a run step without a Part of line', async () => {
    const workflowAgent = anAgent({
      ...selectedAgent,
      stepId: brandId<StepId>({ value: 'step-1' }),
      workflowRunId: brandId<WorkflowRunId>({ value: 'run-1' }),
    });
    store.activeLens = { [SESSION_ID]: 'review' };
    store.selectedAgentId = { [SESSION_ID]: workflowAgent.id };
    store.sessionPhaseRuns = { [SESSION_ID]: [workflowAgent] };
    store.phaseTemplates = {
      'workspace-1': [{ id: 'workflow-1', name: 'Release flow', steps: [] }],
    };
    const workflowSession = aSession({
      ...session,
      workflowRuns: [
        aWorkflowRun({
          id: brandId<WorkflowRunId>({ value: 'run-1' }),
          workflowId: brandId<WorkflowId>({ value: 'workflow-1' }),
          autoRun: true,
        }),
      ],
    });

    render(<SessionWorkspace session={workflowSession} />);

    expect(screen.queryByText('Part of')).toBeNull();
  });
});

const showSkeleton = () => {
  act(() => {
    vi.advanceTimersByTime(150);
  });
};

describe('SessionWorkspace overview', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the overview skeleton while agents have never loaded', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};
    store.sessionPhaseRuns = {};

    render(<SessionWorkspace session={session} />);

    expect(screen.queryByRole('status', { name: 'Loading session overview' })).toBeNull();
    showSkeleton();
    screen.getByRole('status', { name: 'Loading session overview' });
    expect(screen.queryByRole('region', { name: 'Session overview' })).toBeNull();
  });

  it('keeps the overview skeleton visible while plans have never loaded', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};
    store.sessionPlans = {};

    render(<SessionWorkspace session={session} />);
    showSkeleton();

    screen.getByRole('status', { name: 'Loading session overview' });
    expect(screen.queryByRole('region', { name: 'Session overview' })).toBeNull();
  });

  it('skeletons a never-started load rather than claiming an empty overview', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};
    store.sessionPhaseRuns = {};
    store.sessionPlans = {};
    store.sessionLoading = { [SESSION_ID]: { agents: false, plans: false } };

    render(<SessionWorkspace session={session} />);
    showSkeleton();

    screen.getByRole('status', { name: 'Loading session overview' });
    expect(screen.queryByRole('region', { name: 'Session overview' })).toBeNull();
  });

  it('renders cached overview content immediately when both collections are keyed', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};
    store.sessionLoading = { [SESSION_ID]: { agents: false, plans: false } };

    render(<SessionWorkspace session={session} />);

    screen.getByRole('region', { name: 'Session overview' });
    expect(screen.queryByRole('status', { name: 'Loading session overview' })).toBeNull();
  });

  it('turns a stalled skeleton into a retryable failure instead of shimmering forever', async () => {
    vi.useFakeTimers();
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};
    store.sessionPhaseRuns = {};
    store.sessionPlans = {};

    render(<SessionWorkspace session={session} />);
    showSkeleton();

    screen.getByRole('status', { name: 'Loading session overview' });

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(screen.queryByRole('status', { name: 'Loading session overview' })).toBeNull();
    screen.getByText("Couldn't load this session");

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(store.loadPhaseRunsForSession).toHaveBeenCalledWith(SESSION_ID);
    expect(store.loadSessionPlans).toHaveBeenCalledWith(SESSION_ID);
    vi.useRealTimers();
  });
});

describe('SessionWorkspace github issue lens', () => {
  const githubTask = {
    sessionId: SESSION_ID,
    provider: 'github',
    externalId: '42',
    identifier: '#42',
    title: 'Add issue dashboard',
    url: 'https://github.com/goodboy/goodboy/issues/42',
    createdAt: '2026-07-22T12:00:00.000Z',
  };

  it('renders the linked issue when no issue is focused', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.sessionExternalTasks = { [SESSION_ID]: [githubTask] };

    render(<SessionWorkspace session={session} />);

    expect((await screen.findByTestId('github-task-detail')).textContent).toBe('42');
  });

  it('shows the focused issue instead of the linked task when one is set', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.sessionExternalTasks = { [SESSION_ID]: [githubTask] };
    store.focusedGithubIssueNumber = { [SESSION_ID]: 99 };

    render(<SessionWorkspace session={session} />);

    expect((await screen.findByTestId('github-task-detail')).textContent).toBe('99');
  });

  it('shows an empty state when no github issue is linked', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.sessionExternalTasks = {};

    render(<SessionWorkspace session={session} />);

    screen.getByText('No GitHub issue linked');
    expect(screen.queryByTestId('github-task-detail')).toBeNull();
    expect(screen.getByTestId('link-work-action').textContent).toBe('Link work from github');
  });

  it('keeps a visited lens mounted and hidden while another lens shows', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.focusedGithubIssueNumber = { [SESSION_ID]: 12 };

    const { rerender, container } = render(<SessionWorkspace session={session} />);
    const detail = await screen.findByTestId('github-task-detail');

    store.activeLens = { [SESSION_ID]: null };
    rerender(<SessionWorkspace session={session} />);

    expect(screen.getByTestId('github-task-detail')).toBe(detail);
    expect(
      container.querySelector('[data-pane-layer="github_issue"]')?.getAttribute('data-pane-state'),
    ).not.toBe('active');
    expect(
      container.querySelector('[data-pane-layer="overview"]')?.getAttribute('data-pane-state'),
    ).toBe('active');
  });

  it('swaps the empty state for the linked issue once linking writes an external task', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.sessionExternalTasks = {};

    const { rerender } = render(<SessionWorkspace session={session} />);

    screen.getByText('No GitHub issue linked');
    fireEvent.click(screen.getByTestId('link-work-action'));

    store.sessionExternalTasks = { [SESSION_ID]: [githubTask] };
    rerender(<SessionWorkspace session={session} />);

    expect(screen.queryByText('No GitHub issue linked')).toBeNull();
    expect((await screen.findByTestId('github-task-detail')).textContent).toBe('42');
  });

  it('renders the focused issue with no linked task at all', async () => {
    store.activeLens = { [SESSION_ID]: 'github_issue' };
    store.selectedAgentId = {};
    store.sessionExternalTasks = {};
    store.focusedGithubIssueNumber = { [SESSION_ID]: 12 };

    render(<SessionWorkspace session={session} />);

    expect((await screen.findByTestId('github-task-detail')).textContent).toBe('12');
    expect(screen.queryByText('No GitHub issue linked')).toBeNull();
  });
});

describe('SessionWorkspace integration lenses', () => {
  it.each([
    ['linear', 'linear'],
    ['gitlab_issues', 'gitlab'],
    ['jira_issues', 'jira'],
    ['slack_threads', 'slack'],
  ] as const)('mounts the integration pane for the %s lens', async (lens, provider) => {
    store.activeLens = { [SESSION_ID]: lens };
    store.selectedAgentId = {};

    render(<SessionWorkspace session={session} />);

    expect((await screen.findByTestId('integration-pane')).textContent).toBe(provider);
  });
});

const FakeHead = ({ session: shown }: { readonly session: Session }) => (
  <header data-testid="session-head">{shown.id}</header>
);

const renderWithHead = () =>
  render(
    <SessionHeadContext.Provider value={FakeHead}>
      <SessionWorkspace session={session} />
    </SessionHeadContext.Provider>,
  );

describe('SessionWorkspace session head', () => {
  it('draws the session head once, first, above the overview', async () => {
    store.activeLens = { [SESSION_ID]: null };
    store.selectedAgentId = {};

    const { container } = renderWithHead();

    expect(screen.getAllByTestId('session-head')).toHaveLength(1);
    const frame = container.querySelector('[data-session-head-frame]');
    expect(frame?.firstElementChild?.hasAttribute('data-session-lead')).toBe(true);
    const band = frame?.children[1]?.firstElementChild ?? null;
    expect(band?.hasAttribute('data-session-head-band')).toBe(true);
    expect(band?.firstElementChild?.getAttribute('data-testid')).toBe('session-head');
    expect(frame?.lastElementChild?.hasAttribute('data-session-aside')).toBe(true);
    expect(within(screen.getByTestId('pane-tabs')).queryByRole('navigation')).toBeNull();
  });

  it('keeps the one head over the pull request page, with no session tabs handed to it', async () => {
    store.activeLens = { [SESSION_ID]: 'branch' };
    store.selectedAgentId = {};

    renderWithHead();

    await screen.findByTestId('branch-page');
    expect(screen.getAllByTestId('session-head')).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Session pages' })).toBeNull();
  });
});
