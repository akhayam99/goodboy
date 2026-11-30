// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type MountId,
  type PlanId,
  type ProjectId,
  type PullRequestState,
  type SessionEventId,
  type SessionId,
  type StepId,
  type WorkflowId,
  type WorkflowRunId,
} from '@goodboy/types';
import {
  deriveNextSteps,
  type SuggestionAgent,
  type SuggestionCleanupProposal,
  type SuggestionMount,
} from './deriveNextSteps';
import type {
  SuggestionMountEvent,
  SuggestionMountEventKind,
} from '../../store/slices/project-mounts/materializationProposals';
import type { SessionSuggestion } from './types';

type Signals = Parameters<typeof deriveNextSteps>[0]['signals'];

const deriveFrom = (signals: Signals) => deriveNextSteps({ signals });

const sessionId = 'session-1' as SessionId;
const planId = 'plan-1' as PlanId;
const webId = 'project-web' as ProjectId;
const webMountId = 'mount-web' as MountId;

const mountEvent = ({
  id,
  kind,
  projectId = webId,
}: {
  readonly id: string;
  readonly kind: SuggestionMountEventKind;
  readonly projectId?: ProjectId;
}): SuggestionMountEvent => ({
  eventId: id as SessionEventId,
  kind,
  projectId,
  projectName: 'web',
  reason: 'needs the router',
  agentId: 'agent-1' as AgentId,
  turnRunId: null,
  cause: 'scope',
  hasRecordedReason: true,
});

const derive = ({
  openQuestionCount = 0,
  isRunning = false,
  creatorHasOpenQuestions = false,
  isOwnedByRun = false,
  consumedPlanIds = new Set<PlanId>(),
  hasPullRequest = false,
  eligibleThreadCount = 0,
  mainDistance = null,
  mountEvents = [],
}: {
  openQuestionCount?: number;
  isRunning?: boolean;
  creatorHasOpenQuestions?: boolean;
  isOwnedByRun?: boolean;
  consumedPlanIds?: ReadonlySet<PlanId>;
  hasPullRequest?: boolean;
  eligibleThreadCount?: number;
  mainDistance?: number | null;
  mountEvents?: ReadonlyArray<SuggestionMountEvent>;
}) =>
  deriveFrom({
    sessionId,
    workflowRuns: [
      {
        id: 'run-1' as WorkflowRunId,
        title: 'Build',
        advanceState: { kind: 'ready', stepId: 'step-1' as StepId },
        isRunning,
      },
    ],
    plans: [{ id: planId, title: 'Plan', status: 'active', creatorHasOpenQuestions, isOwnedByRun }],
    consumedPlanIds,
    openQuestionCount,
    hasPullRequest,
    eligibleThreadCount,
    mountEvents,
    projects: [
      {
        id: 'mount:mount-1',
        mountId: 'mount-1' as MountId,
        projectId: 'project-1' as ProjectId,
        projectName: 'Goodboy',
        branch: 'feature/goodboy',
        worktreePath: '/tmp/goodboy',
        baseBranch: 'main',
        mainDistance,
      },
    ],
  });

describe('deriveNextSteps', () => {
  it('ranks all suggestion kinds', () => {
    const suggestions = derive({
      openQuestionCount: 2,
      hasPullRequest: true,
      eligibleThreadCount: 1,
      mainDistance: 3,
      mountEvents: [mountEvent({ id: 'event-1', kind: 'proposed' })],
    });
    expect(suggestions.map((suggestion) => suggestion.kind)).toEqual([
      'answer-questions',
      'mount-project',
      'resolve-threads',
      'plan-ready',
      'rebase-project',
    ]);
    expect(suggestions[0]?.payload).toEqual({ count: 2, firstQuestion: null, rootAgentId: null });
  });

  it('uses the shared plan-ready union gates', () => {
    expect(derive({ isRunning: true }).some((suggestion) => suggestion.kind === 'plan-ready')).toBe(
      false,
    );
    expect(
      derive({ creatorHasOpenQuestions: true }).some(
        (suggestion) => suggestion.kind === 'plan-ready',
      ),
    ).toBe(false);
    expect(
      derive({ consumedPlanIds: new Set([planId]) }).some(
        (suggestion) => suggestion.kind === 'plan-ready',
      ),
    ).toBe(false);
    expect(derive({}).some((suggestion) => suggestion.kind === 'plan-ready')).toBe(true);
  });

  it('never offers the plan while a live run owns it, running step or not', () => {
    expect(
      derive({ isOwnedByRun: true }).some((suggestion) => suggestion.kind === 'plan-ready'),
    ).toBe(false);
    expect(
      derive({ isOwnedByRun: true, isRunning: false }).some(
        (suggestion) => suggestion.kind === 'plan-ready',
      ),
    ).toBe(false);
  });

  it('leaves the ready step of a started run to the Start of its Activity row', () => {
    expect(derive({}).some((suggestion) => suggestion.kind === 'workflow-next-step')).toBe(false);
  });

  it('carries the fixable comment count of the selected source, on any host', () => {
    const suggestions = derive({ hasPullRequest: false, eligibleThreadCount: 1 });
    expect(
      suggestions.find((suggestion) => suggestion.kind === 'resolve-threads')?.payload,
    ).toEqual({ eligibleThreadCount: 1 });
    expect(
      derive({ hasPullRequest: true, eligibleThreadCount: 0 }).some(
        (suggestion) => suggestion.kind === 'resolve-threads',
      ),
    ).toBe(false);
  });

  it('carries the proposal payload the timeline row acts on', () => {
    const suggestion = derive({
      mountEvents: [mountEvent({ id: 'event-1', kind: 'proposed' })],
    }).find((candidate) => candidate.kind === 'mount-project');

    expect(suggestion?.title).toBe('Mount web');
    expect(suggestion?.detail).toBe('needs the router');
    expect(suggestion?.payload).toEqual({
      projectId: webId,
      projectName: 'web',
      reason: 'needs the router',
      agentId: 'agent-1',
      eventId: 'event-1',
    });
  });

  it('clears a proposal once the project is mounted or the proposal is dismissed', () => {
    const mounted = derive({
      mountEvents: [
        mountEvent({ id: 'event-1', kind: 'proposed' }),
        mountEvent({ id: 'event-2', kind: 'mounted' }),
      ],
    });
    const dismissed = derive({
      mountEvents: [
        mountEvent({ id: 'event-1', kind: 'proposed' }),
        mountEvent({ id: 'event-2', kind: 'dismissed' }),
      ],
    });
    const reproposed = derive({
      mountEvents: [
        mountEvent({ id: 'event-1', kind: 'proposed' }),
        mountEvent({ id: 'event-2', kind: 'dismissed' }),
        mountEvent({ id: 'event-3', kind: 'proposed' }),
      ],
    });

    expect(mounted.some((suggestion) => suggestion.kind === 'mount-project')).toBe(false);
    expect(dismissed.some((suggestion) => suggestion.kind === 'mount-project')).toBe(false);
    expect(reproposed.some((suggestion) => suggestion.kind === 'mount-project')).toBe(true);
  });

  it('keeps a proposal a settled event for another project never touched', () => {
    const suggestions = derive({
      mountEvents: [
        mountEvent({ id: 'event-1', kind: 'proposed' }),
        mountEvent({ id: 'event-2', kind: 'mounted', projectId: 'project-docs' as ProjectId }),
      ],
    });

    expect(suggestions.filter((suggestion) => suggestion.kind === 'mount-project')).toHaveLength(1);
  });

  it('hides the rebase once a request covers the same distance and its agent did not fail', () => {
    const project = {
      id: 'mount:mount-web',
      mountId: webMountId,
      projectId: webId,
      projectName: 'web',
      branch: 'feature/web',
      worktreePath: '/tmp/web',
      baseBranch: 'main',
      mainDistance: 126,
    };
    const rebaseIds = ({
      rebaseRequest,
      mainDistance = 126,
    }: {
      readonly rebaseRequest: {
        readonly behind: number | null;
        readonly baseBranch?: string | null;
        readonly agentStatus: string | null;
      };
      readonly mainDistance?: number;
    }) =>
      deriveFrom({
        sessionId,
        workflowRuns: [],
        plans: [],
        consumedPlanIds: new Set<PlanId>(),
        openQuestionCount: 0,
        hasPullRequest: false,
        eligibleThreadCount: 0,
        mountEvents: [],
        projects: [
          {
            ...project,
            mainDistance,
            rebaseRequest: { baseBranch: 'main', ...rebaseRequest },
          },
        ],
      }).map((suggestion) => suggestion.id);

    expect(rebaseIds({ rebaseRequest: { behind: 126, agentStatus: 'running' } })).toEqual([]);
    expect(rebaseIds({ rebaseRequest: { behind: 126, agentStatus: 'completed' } })).toEqual([]);
    expect(rebaseIds({ rebaseRequest: { behind: 126, agentStatus: null } })).toEqual([]);
    expect(
      rebaseIds({ rebaseRequest: { behind: 126, baseBranch: null, agentStatus: 'running' } }),
    ).toEqual([]);
    expect(rebaseIds({ rebaseRequest: { behind: 126, agentStatus: 'failed' } })).toEqual([
      'rebase-project:session-1',
    ]);
    expect(
      rebaseIds({ rebaseRequest: { behind: 126, agentStatus: 'completed' }, mainDistance: 129 }),
    ).toEqual(['rebase-project:session-1']);
    expect(
      rebaseIds({ rebaseRequest: { behind: 126, baseBranch: 'develop', agentStatus: 'running' } }),
    ).toEqual(['rebase-project:session-1']);
  });

  it('collapses two mounts of one project into one ordered rebase suggestion', () => {
    const suggestions = deriveFrom({
      sessionId,
      workflowRuns: [],
      plans: [],
      consumedPlanIds: new Set<PlanId>(),
      openQuestionCount: 0,
      hasPullRequest: false,
      eligibleThreadCount: 0,
      mountEvents: [],
      projects: [
        {
          id: 'mount:mount-second',
          mountId: 'mount-second' as MountId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/second',
          worktreePath: '/tmp/web-second',
          baseBranch: 'main',
          mainDistance: 2,
        },
        {
          id: 'mount:mount-first',
          mountId: 'mount-first' as MountId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/first',
          worktreePath: '/tmp/web-first',
          baseBranch: 'main',
          mainDistance: 7,
        },
      ],
    });

    const rebase = suggestions.find((suggestion) => suggestion.kind === 'rebase-project');
    expect(suggestions.filter((suggestion) => suggestion.kind === 'rebase-project')).toHaveLength(
      1,
    );
    expect(rebase?.title).toBe('Rebase web');
    expect(rebase?.detail).toBe('2 branches behind');
    expect(rebase?.payload.targets.map((target) => target.mountId)).toEqual([
      'mount-first',
      'mount-second',
    ]);
  });

  it('suggests rebase and push only for the mount whose folder is present', () => {
    const presentId = brandId<MountId>({ value: 'mount-present' });
    const removedId = brandId<MountId>({ value: 'mount-removed' });
    const mountOf = ({ id }: { readonly id: MountId }) => ({
      mountId: id,
      projectId: webId,
      projectName: 'web',
      branch: `feature/${id}`,
      worktreePath: `/tmp/${id}`,
      push: { kind: 'ahead' as const, ahead: 2 },
      aheadOfBase: 2,
      isClean: true,
      pr: null,
      fetchedAt: null,
    });
    const suggestions = deriveFrom({
      sessionId,
      workflowRuns: [],
      plans: [],
      consumedPlanIds: new Set<PlanId>(),
      openQuestionCount: 0,
      hasPullRequest: false,
      eligibleThreadCount: 0,
      mountEvents: [],
      goneMountIds: new Set<string>(['mount-removed']),
      mounts: [mountOf({ id: presentId }), mountOf({ id: removedId })],
      projects: [
        {
          id: 'mount:mount-present',
          mountId: presentId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/mount-present',
          worktreePath: '/tmp/mount-present',
          baseBranch: 'main',
          mainDistance: 4,
        },
        {
          id: 'mount:mount-removed',
          mountId: removedId,
          projectId: webId,
          projectName: 'web',
          branch: 'feature/mount-removed',
          worktreePath: '/tmp/mount-removed',
          baseBranch: 'main',
          mainDistance: 9,
        },
      ],
    });

    const rebase = suggestions.find((suggestion) => suggestion.kind === 'rebase-project');
    expect(rebase?.payload.targets.map((target) => target.mountId)).toEqual(['mount-present']);
    const pushes = suggestions.filter((suggestion) => suggestion.kind === 'push-branch');
    expect(pushes.map((push) => push.payload.mountId)).toEqual(['mount-present']);
  });

  it('sorts several projects by distance and then project name without reordering ties', () => {
    const suggestions = deriveFrom({
      sessionId,
      workflowRuns: [],
      plans: [],
      consumedPlanIds: new Set<PlanId>(),
      openQuestionCount: 0,
      hasPullRequest: false,
      eligibleThreadCount: 0,
      mountEvents: [],
      projects: [
        {
          id: 'mount:mount-zulu',
          mountId: 'mount-zulu' as MountId,
          projectId: 'project-zulu' as ProjectId,
          projectName: 'Zulu',
          branch: 'feature/zulu',
          worktreePath: '/tmp/zulu',
          baseBranch: 'main',
          mainDistance: 3,
        },
        {
          id: 'mount:mount-alpha-first',
          mountId: 'mount-alpha-first' as MountId,
          projectId: 'project-alpha' as ProjectId,
          projectName: 'Alpha',
          branch: 'feature/alpha-first',
          worktreePath: '/tmp/alpha-first',
          baseBranch: 'main',
          mainDistance: 3,
        },
        {
          id: 'mount:mount-alpha-second',
          mountId: 'mount-alpha-second' as MountId,
          projectId: 'project-alpha' as ProjectId,
          projectName: 'Alpha',
          branch: 'feature/alpha-second',
          worktreePath: '/tmp/alpha-second',
          baseBranch: 'main',
          mainDistance: 3,
        },
        {
          id: 'mount:mount-far',
          mountId: 'mount-far' as MountId,
          projectId: 'project-far' as ProjectId,
          projectName: 'Far',
          branch: 'feature/far',
          worktreePath: '/tmp/far',
          baseBranch: 'develop',
          mainDistance: 8,
        },
      ],
    });

    const rebase = suggestions.find((suggestion) => suggestion.kind === 'rebase-project');
    expect(rebase?.title).toBe('Rebase 4 branches');
    expect(rebase?.detail).toBe('3 folders behind');
    expect(rebase?.payload.targets.map((target) => target.mountId)).toEqual([
      'mount-far',
      'mount-alpha-first',
      'mount-alpha-second',
      'mount-zulu',
    ]);
  });

  describe("a rebase on a tree with changes that aren't committed", () => {
    const behindProject = ({
      id,
      isClean,
      changedCount,
      mainDistance = 4,
    }: {
      readonly id: string;
      readonly isClean: boolean | null;
      readonly changedCount: number | null;
      readonly mainDistance?: number;
    }) => ({
      id: `mount:${id}`,
      mountId: id as MountId,
      projectId: `project-${id}` as ProjectId,
      projectName: id,
      branch: `feature/${id}`,
      worktreePath: `/tmp/${id}`,
      baseBranch: 'main',
      mainDistance,
      isClean,
      changedCount,
    });

    const rebaseOf = (projects: ReadonlyArray<ReturnType<typeof behindProject>>) =>
      deriveFrom({
        sessionId,
        workflowRuns: [],
        plans: [],
        consumedPlanIds: new Set<PlanId>(),
        openQuestionCount: 0,
        hasPullRequest: false,
        eligibleThreadCount: 0,
        mountEvents: [],
        projects,
      }).find((suggestion) => suggestion.kind === 'rebase-project');

    it('offers a dirty target and leaves overlap classification to Git', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: false, changedCount: 11 }),
      ]);

      expect(rebase?.detail).toBe('4 behind');
      expect(rebase?.payload.targets.map((target) => target.dirtyCount)).toEqual([11]);
    });

    it('keeps the behind line when one file is dirty', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: false, changedCount: 1 }),
      ]);

      expect(rebase?.detail).toBe('4 behind');
    });

    it('keeps the plain behind line and a clean target when the tree is clean', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: true, changedCount: 0 }),
      ]);

      expect(rebase?.detail).toBe('4 behind');
      expect(rebase?.payload.targets.map((target) => target.dirtyCount)).toEqual([0]);
    });

    it('treats a tree it could not read as clean and leaves the guard to the store', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: null, changedCount: null }),
      ]);

      expect(rebase?.detail).toBe('4 behind');
      expect(rebase?.payload.targets.map((target) => target.dirtyCount)).toEqual([0]);
    });

    it('offers dirty and clean branches in distance order', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'notify-relay', isClean: false, changedCount: 3, mainDistance: 9 }),
        behindProject({ id: 'payments-api', isClean: true, changedCount: 0, mainDistance: 2 }),
      ]);

      expect(rebase?.title).toBe('Rebase 2 branches');
      expect(rebase?.payload.targets.map((target) => target.mountId)).toEqual([
        'notify-relay',
        'payments-api',
      ]);
    });

    it('offers all branches when both are dirty', () => {
      const rebase = rebaseOf([
        behindProject({ id: 'notify-relay', isClean: false, changedCount: 3 }),
        behindProject({ id: 'payments-api', isClean: false, changedCount: 5 }),
      ]);

      expect(rebase?.detail).toBe('2 folders behind');
      expect(rebase?.payload.targets.every((target) => target.dirtyCount > 0)).toBe(true);
    });

    it('keeps its fingerprint stable when only local dirty files change', () => {
      const dirty = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: false, changedCount: 11 }),
      ]);
      const clean = rebaseOf([
        behindProject({ id: 'ledger-core', isClean: true, changedCount: 0 }),
      ]);

      expect(dirty?.fingerprint).toBe(clean?.fingerprint);
    });
  });
});

const BASE_PARAMS = {
  sessionId,
  workflowRuns: [],
  plans: [],
  consumedPlanIds: new Set<PlanId>(),
  openQuestionCount: 0,
  hasPullRequest: false,
  eligibleThreadCount: 0,
  mountEvents: [],
  projects: [],
};

const agent = (overrides: Partial<SuggestionAgent> = {}): SuggestionAgent => ({
  id: 'agent-1' as AgentId,
  label: 'Implementer',
  roleKind: 'implementer',
  status: 'completed',
  workflowRunId: null,
  ordinal: 1,
  pendingSignal: null,
  isStoppedByRestart: false,
  ...overrides,
});

const pr = (overrides: Partial<PullRequestState> = {}): PullRequestState => ({
  number: 618,
  title: 'Fix it',
  url: 'https://github.com/acme/repo/pull/618',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'feature',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const mount = (overrides: Partial<SuggestionMount> = {}): SuggestionMount => ({
  mountId: webMountId,
  projectId: webId,
  projectName: 'web',
  branch: 'feature/web',
  worktreePath: '/tmp/web',
  push: null,
  aheadOfBase: null,
  isClean: true,
  pr: null,
  fetchedAt: null,
  ...overrides,
});

const cleanupProposal = (
  overrides: Partial<SuggestionCleanupProposal> = {},
): SuggestionCleanupProposal => ({
  requestId: 'cleanup:merge_cleanup:mount-web:feature/web',
  mountId: webMountId,
  projectName: 'web',
  branch: 'feature/web',
  prNumber: 612,
  sizeBytes: 412 * 1024 * 1024,
  isArchived: false,
  ...overrides,
});

describe('deriveNextSteps eleven new kinds', () => {
  it('suggests approving a pending permission request', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [
        agent({
          pendingSignal: { kind: 'permission', toolUseId: 'tool-1', toolName: 'pnpm test' },
        }),
      ],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'approve-tool');
    expect(suggestion?.title).toBe('Approve a command');
    expect(suggestion?.detail).toBe('Implementer wants to run pnpm test');
    expect(suggestion?.band).toBe(0);
  });

  it('suggests signing back in when the last run hit auth_required', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ pendingSignal: { kind: 'auth', providerId: 'anthropic' } })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'sign-in');
    expect(suggestion?.title).toBe('Sign in to Claude');
    expect(suggestion?.detail).toBe('Implementer stopped: signed out');
  });

  it('offers one resume for every agent the restart stopped, workflow steps included', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [
        agent({ id: 'agent-1' as AgentId, status: 'stopped', isStoppedByRestart: true }),
        agent({
          id: 'agent-2' as AgentId,
          status: 'stopped',
          isStoppedByRestart: true,
          workflowRunId: 'run-1' as WorkflowRunId,
        }),
        agent({ id: 'agent-3' as AgentId, status: 'stopped' }),
      ],
    });
    const resume = suggestions.filter((candidate) => candidate.kind === 'resume-agents');
    expect(resume).toHaveLength(1);
    expect(resume[0]?.title).toBe('Continue 2 stopped agents');
    expect(resume[0]?.payload).toEqual({ agentIds: ['agent-1', 'agent-2'] });
  });

  it('names the agent when the restart stopped only one', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'stopped', isStoppedByRestart: true, label: 'Debugger' })],
    });
    expect(suggestions.find((candidate) => candidate.kind === 'resume-agents')?.title).toBe(
      'Continue Debugger',
    );
  });

  it('suggests retrying the last standalone agent when it failed', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [
        agent({ id: 'agent-1' as AgentId, ordinal: 1, status: 'completed' }),
        agent({ id: 'agent-2' as AgentId, ordinal: 2, status: 'failed', label: 'Debugger' }),
      ],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'retry-agent');
    expect(suggestion?.title).toBe('Retry Debugger');
    expect(suggestion?.payload).toEqual({ agentId: 'agent-2', agentKind: 'implementer' });
  });

  it('suggests reviewing the changes when the last standalone implementer finished clean', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'implementer' })],
    });
    expect(suggestions.map((candidate) => candidate.kind)).toEqual(['check-changes']);
  });

  it('never suggests both retry and review for the same last agent', () => {
    const retrySuggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'failed' })],
    });
    expect(retrySuggestions.some((candidate) => candidate.kind === 'check-changes')).toBe(false);

    const reviewerAlreadyRan = deriveFrom({
      ...BASE_PARAMS,
      agents: [
        agent({ id: 'agent-1' as AgentId, ordinal: 1, roleKind: 'implementer' }),
        agent({ id: 'agent-2' as AgentId, ordinal: 2, roleKind: 'reviewer' }),
      ],
    });
    expect(reviewerAlreadyRan.some((candidate) => candidate.kind === 'check-changes')).toBe(false);
  });

  it('leaves a workflow agent out of the standalone retry/review pick', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'failed', workflowRunId: 'run-1' as WorkflowRunId })],
    });
    expect(suggestions.some((candidate) => candidate.kind === 'retry-agent')).toBe(false);
  });

  it('suggests continuing with the recommended workflow once a standalone scout finishes', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'scout', label: 'Scout' })],
      hasGoal: true,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'continue-with-workflow');
    expect(suggestion?.title).toBe('Continue with a workflow');
    expect(suggestion?.detail).toBe('Plan and ship picks up from what Scout found');
    expect(suggestion?.payload).toEqual({
      workflowId: 'workflow-1',
      workflowName: 'Plan and ship',
    });
  });

  it('suggests continuing with a workflow once a standalone generic agent finishes too', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'generic' })],
      hasGoal: true,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    expect(suggestions.some((candidate) => candidate.kind === 'continue-with-workflow')).toBe(true);
  });

  it('never suggests continuing with a workflow for an implementer, a running workflow, no goal, or no preset', () => {
    const implementerFinished = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'implementer' })],
      hasGoal: true,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    expect(
      implementerFinished.some((candidate) => candidate.kind === 'continue-with-workflow'),
    ).toBe(false);

    const workflowAlreadyAttached = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'scout' })],
      workflowRuns: [
        {
          id: 'run-1' as WorkflowRunId,
          title: 'Existing run',
          advanceState: { kind: 'blocked' },
          isRunning: false,
        },
      ],
      hasGoal: true,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    expect(
      workflowAlreadyAttached.some((candidate) => candidate.kind === 'continue-with-workflow'),
    ).toBe(false);

    const noGoal = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'scout' })],
      hasGoal: false,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    expect(noGoal.some((candidate) => candidate.kind === 'continue-with-workflow')).toBe(false);

    const noPreset = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'scout' })],
      hasGoal: true,
      recommendedWorkflow: null,
    });
    expect(noPreset.some((candidate) => candidate.kind === 'continue-with-workflow')).toBe(false);
  });

  it('offers continuing with a workflow again once the session only has a discarded run', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'completed', roleKind: 'scout' })],
      hasGoal: true,
      hasEverAttachedWorkflow: false,
      recommendedWorkflow: { id: 'workflow-1' as WorkflowId, name: 'Plan and ship' },
    });
    expect(suggestions.some((candidate) => candidate.kind === 'continue-with-workflow')).toBe(true);
  });

  it('suggests fixing failing checks on an open PR', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ pr: pr({ checks: 'failure' }) })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'fix-checks');
    expect(suggestion?.title).toBe('Fix failing checks on #618');
  });

  it('suggests marking a green draft PR ready for review', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ pr: pr({ isDraft: true, checks: 'success' }) })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'mark-ready');
    expect(suggestion?.title).toBe('Mark #618 ready for review');
  });

  it('suggests merging an approved, green, mergeable PR', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [
        mount({ pr: pr({ reviewDecision: 'approved', checks: 'success', mergeable: true }) }),
      ],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'merge-pr');
    expect(suggestion?.title).toBe('Merge #618');
    expect(suggestion?.payload).toMatchObject({ defaultMethod: 'squash' });
  });

  it('never suggests merging a PR that is not actually mergeable', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [
        mount({ pr: pr({ reviewDecision: 'approved', checks: 'success', mergeable: false }) }),
      ],
    });
    expect(suggestions.some((candidate) => candidate.kind === 'merge-pr')).toBe(false);
  });

  it('suggests opening a pull request once a mount is ahead of base with no PR yet', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ pr: null, aheadOfBase: 7 })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'open-pr');
    expect(suggestion?.title).toBe('Open a pull request for feature/web');
    expect(suggestion?.detail).toBe('web · 7 commits ahead');
    expect(suggestion?.payload).toMatchObject({
      mountId: webMountId,
      branch: 'feature/web',
      worktreePath: '/tmp/web',
    });
  });

  describe('with several branches of one project and no pull request', () => {
    const paymentsMount = ({
      branch,
      aheadOfBase,
      prNumber = null,
    }: {
      readonly branch: string;
      readonly aheadOfBase: number;
      readonly prNumber?: number | null;
    }): SuggestionMount =>
      mount({
        mountId: brandId<MountId>({ value: `mount-${branch}` }),
        projectName: 'payments-api',
        branch,
        worktreePath: `/w/payments-api/${branch}`,
        aheadOfBase,
        pr: prNumber === null ? null : pr({ number: prNumber }),
      });

    const SEVERAL_MOUNTS = [
      paymentsMount({ branch: 'hl/ledger-export', aheadOfBase: 2 }),
      paymentsMount({ branch: 'hl/refund-retry', aheadOfBase: 5 }),
      paymentsMount({ branch: 'hl/payout-banner', aheadOfBase: 3, prNumber: 9993 }),
      paymentsMount({ branch: 'hl/webhook-dedupe', aheadOfBase: 2 }),
    ];

    const openPrRows = (suggestions: ReadonlyArray<SessionSuggestion>) =>
      suggestions.filter((candidate) => candidate.kind === 'open-pr');

    it('shows one row that names the branch furthest ahead and opens that same worktree', () => {
      const rows = openPrRows(deriveFrom({ ...BASE_PARAMS, mounts: SEVERAL_MOUNTS }));

      expect(rows).toHaveLength(1);
      expect(rows[0]?.title).toBe('Open a pull request for hl/refund-retry');
      expect(rows[0]?.detail).toBe('payments-api · 5 commits ahead');
      expect(rows[0]?.payload).toMatchObject({
        mountId: 'mount-hl/refund-retry',
        branch: 'hl/refund-retry',
        worktreePath: '/w/payments-api/hl/refund-retry',
      });
    });

    it('lists every branch without a pull request, ranked, and never one that has a PR', () => {
      const [row] = openPrRows(deriveFrom({ ...BASE_PARAMS, mounts: SEVERAL_MOUNTS }));
      if (row?.kind !== 'open-pr') {
        throw new Error('Missing open-pr row');
      }

      expect(row.payload.targets.map((target) => target.branch)).toEqual([
        'hl/refund-retry',
        'hl/ledger-export',
        'hl/webhook-dedupe',
      ]);
    });

    it('picks the same branch whatever order the mounts arrive in', () => {
      const forward = openPrRows(deriveFrom({ ...BASE_PARAMS, mounts: SEVERAL_MOUNTS }));
      const reversed = openPrRows(
        deriveFrom({ ...BASE_PARAMS, mounts: [...SEVERAL_MOUNTS].reverse() }),
      );

      expect(reversed).toEqual(forward);
    });

    it('leads with the branch whose Scribe text is under way', () => {
      const [row] = openPrRows(
        deriveFrom({
          ...BASE_PARAMS,
          mounts: [
            ...SEVERAL_MOUNTS,
            mount({
              ...paymentsMount({ branch: 'hl/fx-rounding', aheadOfBase: 1 }),
              scribe: 'ready',
            }),
          ],
        }),
      );

      expect(row?.title).toBe('Open a pull request for hl/fx-rounding');
      expect(row?.detail).toBe('payments-api · Scribe wrote the text, review it');
    });

    it('moves to the next branch once the lead one is put away with Not now', () => {
      const [row] = openPrRows(
        deriveFrom({
          ...BASE_PARAMS,
          mounts: SEVERAL_MOUNTS,
          dismissedFingerprints: new Set(['open-pr:mount-hl/refund-retry:5']),
        }),
      );
      if (row?.kind !== 'open-pr') {
        throw new Error('Missing open-pr row');
      }

      expect(row.title).toBe('Open a pull request for hl/ledger-export');
      expect(row.fingerprint).toBe('open-pr:mount-hl/ledger-export:2');
      expect(row.payload.targets.map((target) => target.branch)).toEqual([
        'hl/ledger-export',
        'hl/webhook-dedupe',
      ]);
    });
  });

  it.each([
    ['writing', 'Scribe is writing the text'],
    ['creating', 'Opening the pull request'],
    ['ready', 'Scribe wrote the text, review it'],
  ] as const)(
    'says what the %s text job is doing on the open pull request row',
    (scribe, detail) => {
      const suggestions = deriveFrom({
        ...BASE_PARAMS,
        mounts: [mount({ pr: null, aheadOfBase: 7, scribe })],
      });
      const suggestion = suggestions.find((candidate) => candidate.kind === 'open-pr');
      expect(suggestion?.detail).toBe(`web · ${detail}`);
      expect(suggestion?.payload).toMatchObject({ scribe });
    },
  );

  it('suggests pushing unpushed commits on a clean worktree', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ push: { kind: 'ahead', ahead: 4 }, isClean: true })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'push-branch');
    expect(suggestion?.title).toBe('Push 4 commits');
  });

  it('suggests nothing to push once every commit is on origin', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ push: { kind: 'in-sync' }, aheadOfBase: 8, pr: pr() })],
    });
    expect(suggestions.some((candidate) => candidate.kind === 'push-branch')).toBe(false);
  });

  it('says a branch with no remote copy is not pushed yet', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ push: { kind: 'not-pushed', commits: 3 } })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'push-branch');
    expect(suggestion?.title).toBe('Push the branch');
    expect(suggestion?.detail).toBe('Not pushed yet · 3 commits');
  });

  it('says a force-pushed remote diverged instead of offering a push', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ push: { kind: 'diverged', ahead: 2, behind: 3 } })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'push-branch');
    expect(suggestion?.title).toBe('Branch diverged from origin');
    expect(suggestion?.detail).toBe('2 commits here, 3 commits on origin');
    expect(suggestion?.kind === 'push-branch' ? suggestion.payload.state : null).toBe('diverged');
  });

  it('never suggests pushing a dirty worktree', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      mounts: [mount({ push: { kind: 'ahead', ahead: 4 }, isClean: false })],
    });
    expect(suggestions.some((candidate) => candidate.kind === 'push-branch')).toBe(false);
  });

  it('skips every mount-derived push/PR/merge suggestion of the mount an agent runs on', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      agents: [agent({ status: 'running', mountId: webMountId })],
      mounts: [
        mount({ push: { kind: 'ahead', ahead: 4 }, pr: null, aheadOfBase: 7 }),
        mount({ pr: pr({ checks: 'failure' }) }),
      ],
    });
    expect(
      suggestions.some((candidate) =>
        ['push-branch', 'open-pr', 'mark-ready', 'merge-pr', 'fix-checks'].includes(candidate.kind),
      ),
    ).toBe(false);
  });

  describe('per branch gate', () => {
    const otherMountId: MountId = JSON.parse(JSON.stringify('mount-payments-b'));
    const kindsFor = ({ agents }: { readonly agents: ReadonlyArray<SuggestionAgent> }) =>
      deriveFrom({
        ...BASE_PARAMS,
        agents,
        mounts: [
          mount({ pr: pr({ isDraft: true, checks: 'success' }) }),
          mount({
            mountId: otherMountId,
            branch: 'feature/ledger',
            pr: pr({ number: 619, checks: 'failure' }),
          }),
        ],
      }).map((candidate) => candidate.id);

    it('keeps fix checks and mark ready of branch B while an agent runs on branch A', () => {
      const ids = kindsFor({ agents: [agent({ status: 'running', mountId: webMountId })] });
      expect(ids).toContain(`fix-checks:${otherMountId}`);
      expect(ids).not.toContain(`mark-ready:${webMountId}`);
    });

    it('gates nothing for a running agent without a mount when the session has two mounts', () => {
      const ids = kindsFor({ agents: [agent({ status: 'running' })] });
      expect(ids).toContain(`fix-checks:${otherMountId}`);
      expect(ids).toContain(`mark-ready:${webMountId}`);
    });

    it('gates the only mount for a running agent without a mount', () => {
      const ids = deriveFrom({
        ...BASE_PARAMS,
        agents: [agent({ status: 'running' })],
        mounts: [mount({ pr: pr({ isDraft: true, checks: 'success' }) })],
      }).map((candidate) => candidate.id);
      expect(ids).not.toContain(`mark-ready:${webMountId}`);
    });

    it('hides fix checks of the only mount for a running agent without a mount', () => {
      const ids = deriveFrom({
        ...BASE_PARAMS,
        agents: [agent({ status: 'running' })],
        mounts: [mount({ pr: pr({ checks: 'failure' }) })],
      }).map((candidate) => candidate.id);
      expect(ids).not.toContain(`fix-checks:${webMountId}`);
    });

    it('gates nothing for an agent that is not running', () => {
      const ids = kindsFor({ agents: [agent({ status: 'completed', mountId: webMountId })] });
      expect(ids).toContain(`mark-ready:${webMountId}`);
    });
  });

  describe('open pull request title', () => {
    const titleFor = ({ mounts }: { readonly mounts: ReadonlyArray<SuggestionMount> }) =>
      deriveFrom({ ...BASE_PARAMS, mounts })
        .filter((candidate) => candidate.kind === 'open-pr')
        .map((candidate) => candidate.title)
        .sort();
    const ahead = { aheadOfBase: 2 };

    it('names the branch with one mount, so a compact row still says which', () => {
      expect(titleFor({ mounts: [mount({ ...ahead, projectName: 'payments-api' })] })).toEqual([
        'Open a pull request for feature/web',
      ]);
    });

    it('names the branch when two mounts share a folder', () => {
      expect(
        titleFor({
          mounts: [
            mount({ ...ahead, projectName: 'payments-api', branch: 'feature/credits' }),
            mount({
              ...ahead,
              mountId: JSON.parse(JSON.stringify('mount-payments-b')),
              projectName: 'payments-api',
              branch: 'feature/refunds',
            }),
          ],
        }),
      ).toEqual(['Open a pull request for feature/credits']);
    });

    it('names the branch when two mounts sit in two folders', () => {
      expect(
        titleFor({
          mounts: [
            mount({ ...ahead, projectName: 'payments-api' }),
            mount({
              ...ahead,
              mountId: JSON.parse(JSON.stringify('mount-ledger')),
              projectId: JSON.parse(JSON.stringify('project-ledger')),
              projectName: 'ledger-core',
              branch: 'feature/ledger',
            }),
          ],
        }),
      ).toEqual(['Open a pull request for feature/ledger']);
    });
  });

  it('suggests closing a worktree once its cleanup proposal is pending', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      cleanupProposals: [cleanupProposal()],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'close-worktree');
    expect(suggestion?.title).toBe('Remove the web worktree');
    expect(suggestion?.detail).toBe('#612 merged · 412 MB');
  });

  it('says why an archived session keeps a worktree when no pull request merged', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      cleanupProposals: [cleanupProposal({ prNumber: null, isArchived: true, sizeBytes: null })],
    });
    const suggestion = suggestions.find((candidate) => candidate.kind === 'close-worktree');
    expect(suggestion?.detail).toBe('Session archived');
  });

  it('groups two merged worktrees into one row that removes both', () => {
    const suggestions = deriveFrom({
      ...BASE_PARAMS,
      cleanupProposals: [
        cleanupProposal(),
        cleanupProposal({
          requestId: 'cleanup:merge_cleanup:mount-api:feature/api',
          projectName: 'payments-api',
          branch: 'feature/api',
          prNumber: 418,
          sizeBytes: 612 * 1024 * 1024,
        }),
      ],
    });
    const rows = suggestions.filter((candidate) => candidate.kind === 'close-worktree');
    expect(rows).toHaveLength(1);
    expect(rows[0]?.title).toBe('Remove 2 merged worktrees');
    expect(rows[0]?.detail).toBe('web #612, payments-api #418 · 1.0 GB');
    expect(rows[0]?.kind === 'close-worktree' ? rows[0].payload.worktrees.length : 0).toBe(2);
  });

  describe('archiving a finished session', () => {
    const MERGED = { merged: 1, closed: 0 };

    it('offers Archive this session once every branch is merged and no worktree waits', () => {
      const suggestions = deriveFrom({
        ...BASE_PARAMS,
        settledBranches: MERGED,
        cleanupProposals: [cleanupProposal()],
      });

      expect(suggestions.map((candidate) => candidate.kind)).toEqual(['close-worktree']);
      const archive = deriveFrom({ ...BASE_PARAMS, settledBranches: MERGED }).find(
        (candidate) => candidate.kind === 'archive-session',
      );
      expect(archive?.title).toBe('Archive this session');
      expect(archive?.detail).toBe('All branches merged');
      expect(archive?.kind === 'archive-session' ? archive.payload.branchCount : 0).toBe(1);
    });

    it('says closed, or merged or closed, when the branches ended differently', () => {
      const reasonOf = (settledBranches: { merged: number; closed: number }) =>
        deriveFrom({ ...BASE_PARAMS, settledBranches }).find(
          (candidate) => candidate.kind === 'archive-session',
        )?.detail;

      expect(reasonOf({ merged: 0, closed: 2 })).toBe('All branches closed');
      expect(reasonOf({ merged: 1, closed: 1 })).toBe('All branches merged or closed');
    });

    it('offers nothing while a branch is still live, which the caller reports as none settled', () => {
      expect(
        deriveFrom({ ...BASE_PARAMS, settledBranches: { merged: 0, closed: 0 } }).some(
          (candidate) => candidate.kind === 'archive-session',
        ),
      ).toBe(false);
    });

    it.each([
      ['a question is open', { openQuestionCount: 1 }],
      ['an agent runs', { agents: [agent({ status: 'running' })] }],
      ['an agent waits to start', { agents: [agent({ status: 'pending' })] }],
      ['an agent is blocked', { agents: [agent({ status: 'blocked' })] }],
      [
        'a run is working',
        {
          workflowRuns: [
            {
              id: brandId<WorkflowRunId>({ value: 'run-1' }),
              title: 'Build',
              advanceState: { kind: 'running' },
              isRunning: true,
            },
          ],
        },
      ],
    ])('offers nothing while %s', (_name, over) => {
      const suggestions = deriveFrom({ ...BASE_PARAMS, settledBranches: MERGED, ...over });

      expect(suggestions.some((candidate) => candidate.kind === 'archive-session')).toBe(false);
    });

    it('goes away with Not now, by fingerprint, and returns for a different branch count', () => {
      const first = deriveFrom({ ...BASE_PARAMS, settledBranches: MERGED }).find(
        (candidate) => candidate.kind === 'archive-session',
      );
      const dismissed = new Set([first?.fingerprint ?? '']);

      expect(
        deriveFrom({
          ...BASE_PARAMS,
          settledBranches: MERGED,
          dismissedFingerprints: dismissed,
        }).some((candidate) => candidate.kind === 'archive-session'),
      ).toBe(false);
      expect(
        deriveFrom({
          ...BASE_PARAMS,
          settledBranches: { merged: 2, closed: 0 },
          dismissedFingerprints: dismissed,
        }).some((candidate) => candidate.kind === 'archive-session'),
      ).toBe(true);
    });
  });
});
