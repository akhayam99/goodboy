// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../chat/turn', async () =>
  (await import('../../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../permissions/permissions', async () =>
  (await import('../../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../providers/providers', async () =>
  (await import('../../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../providers/routing', async () =>
  (await import('../../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../budget/budget', async () =>
  (await import('../../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../workflows/workflows', async () =>
  (await import('../../../../store/storyHarness')).workflowsModuleMock(),
);
vi.mock('../../../worktree/worktree', async () =>
  (await import('../../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../../shared/lib/repo', async () =>
  (await import('../../../../store/storyHarness')).repoModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type MountId,
  type OpenQuestion,
  type OpenQuestionId,
  type Session,
} from '@goodboy/types';
import { aProject, aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../actions/components/ObjectMenuProvider';
import { aDelegation, aView, FIXTURE_ROOT } from '../../../auto/testing/autoViewFixtures';
import { branchTabFactsOf } from '../../../branch/branchTabFactsOf';
import { stackKey } from '../../../../store/slices/navigation/currentStack';
import { branchPlace } from '../../../../store/slices/navigation/place';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { branchWorkTabRegistration } from '../../branchWorkTabRegistration';
import { aMountView } from '../../testing/aMountView';

const SESSION = aSession();
const AT = brandId<IsoDateTime>({ value: '2026-11-07T10:00:00.000Z' });
const PAYMENTS = aProject({ name: 'payments-api' });
const NOTIFY = aProject({ name: 'notify-relay' });
const DUP = aMountView({
  key: 'dup',
  sessionId: SESSION.id,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: 'fix/duplicate-credit',
});
const RETRY = aMountView({
  key: 'retry',
  sessionId: SESSION.id,
  projectId: NOTIFY.id,
  projectName: 'notify-relay',
  branch: 'feat/retry-budget',
});
const THIRD = aMountView({
  key: 'third',
  sessionId: SESSION.id,
  projectId: PAYMENTS.id,
  projectName: 'payments-api',
  branch: 'chore/ledger-cleanup',
});

const IMPLEMENTER = anAgent({ sessionId: SESSION.id, name: 'Implementer', mountId: DUP.id });
const SCOUT = anAgent({ sessionId: SESSION.id, name: 'Scout', mountId: DUP.id });
const ELSEWHERE = anAgent({ sessionId: SESSION.id, name: 'Tester', mountId: RETRY.id });
const AGENTS = [IMPLEMENTER, SCOUT, ELSEWHERE];

type QuestionParams = {
  readonly id: string;
  readonly askerId: OpenQuestion['createdByAgentId'];
};

const questionOf = ({ id, askerId }: QuestionParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: SESSION.id,
  ...(askerId === undefined ? {} : { createdByAgentId: askerId }),
  text: `Question ${id}`,
  suggestedAnswers: ['Yes', 'No'],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: AT,
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  useOpenQuestions.setState({ staged: [] });
  useAppStore.setState({
    currentSessionId: SESSION.id,
    sessions: [SESSION],
    projects: [PAYMENTS, NOTIFY],
    sessionMounts: { [SESSION.id]: [DUP, RETRY, THIRD] },
    sessionPhaseRuns: { [SESSION.id]: AGENTS },
    sessionOpenQuestions: { [SESSION.id]: [] },
    sessionAnsweredQuestions: { [SESSION.id]: [] },
    sessionArtifacts: { [SESSION.id]: [] },
    sessionPlans: { [SESSION.id]: [] },
    groupBySession: { [SESSION.id]: 'branch' },
    loadAutoTrees: vi.fn(async () => undefined),
    loadSessionOpenQuestions: vi.fn(async () => undefined),
    loadSessionAnsweredQuestions: vi.fn(async () => undefined),
  });
});

afterEach(cleanup);

type WorkProps = {
  readonly session: Session;
  readonly mountId: MountId;
  readonly mountPath: string | null;
};

const WorkTab = ({ session, mountId, mountPath }: WorkProps) => {
  const work = branchWorkTabRegistration.useWork({ session, mountId, mountPath });
  return <>{branchWorkTabRegistration.render({ session, work })}</>;
};

const WorkBadge = ({ session, mountId, mountPath }: WorkProps) => {
  const work = branchWorkTabRegistration.useWork({ session, mountId, mountPath });
  const fact = branchTabFactsOf({
    pullRequestState: 'none',
    commentsNeedYou: 0,
    commentsOpen: 0,
    files: null,
    diff: null,
    commits: null,
    notPushed: null,
    checks: null,
    checksUnreadReason: null,
    work: work.counts,
  }).work;
  return (
    <output data-work-badge={fact.tone ?? 'none'} title={fact.tooltip ?? ''}>
      {fact.text}
    </output>
  );
};

const renderWork = (mount: typeof DUP = DUP) =>
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <WorkTab session={SESSION} mountId={mount.id} mountPath={mount.worktreePath} />
        <WorkBadge session={SESSION} mountId={mount.id} mountPath={mount.worktreePath} />
      </ObjectMenuProvider>
    </ToastProvider>,
  );

const topPlaceOf = () => {
  const state = useAppStore.getState();
  const stack = state.navigation[stackKey(state)];
  return stack?.entries[stack.index]?.place;
};

describe('the Runs tab of a branch', () => {
  it('lists the runs that touched the branch as one list, with no other section', async () => {
    renderWork();

    const list = await screen.findByRole('list', { name: 'Runs on this branch' });
    expect(within(list).getAllByRole('button', { name: /^Open / })).toHaveLength(2);
    for (const name of ['Leads', 'Questions', 'Artifacts', 'Runs', 'Earlier runs']) {
      expect(screen.queryByRole('heading', { name })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: 'All artifacts' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open activity' })).toBeNull();
  });

  it('reads the Leads of the session when the page opens, so an older one is listed too', async () => {
    const root = anAgent({
      id: FIXTURE_ROOT,
      sessionId: SESSION.id,
      kind: 'auto',
      name: 'Fix the duplicate credit',
      status: 'running',
    });
    const helper = anAgent({
      id: brandId<AgentId>({ value: 'agent-fixer' }),
      sessionId: SESSION.id,
      parentAgentId: FIXTURE_ROOT,
      status: 'completed',
    });
    const view = aView({
      delegations: [
        {
          ...aDelegation({ key: 'fixer', role: 'implementer', state: 'running' }),
          target: { mountId: 'mount-replaced', projectId: DUP.projectId, branch: DUP.branch },
        },
      ],
    });
    const loadAutoTrees = vi.fn(async () => {
      useAppStore.setState({ autoTreeViews: { [SESSION.id]: [view] } });
    });
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION.id]: [...AGENTS, root, helper] },
      autoTreeViews: {},
      loadAutoTrees,
    });

    renderWork();

    const list = await screen.findByRole('list', { name: 'Runs on this branch' });
    await waitFor(() =>
      expect(within(list).getAllByRole('button', { name: /^Open / })).toHaveLength(3),
    );
    expect(loadAutoTrees).toHaveBeenCalledWith({ sessionId: SESSION.id });
  });

  it('draws the list before any question or artifact is read', async () => {
    useAppStore.setState({
      sessionOpenQuestions: {},
      sessionAnsweredQuestions: {},
      sessionArtifacts: {},
      sessionPlans: {},
    });

    renderWork();

    await screen.findByRole('list', { name: 'Runs on this branch' });
  });

  it('loads the open questions when the store has none and then reads the Answer verb', async () => {
    const loaded = questionOf({ id: 'on-dup', askerId: IMPLEMENTER.id });
    const loadSessionOpenQuestions = vi.fn(async () => {
      useAppStore.setState({ sessionOpenQuestions: { [SESSION.id]: [loaded] } });
    });
    useAppStore.setState({ sessionOpenQuestions: {}, loadSessionOpenQuestions });

    renderWork();

    await screen.findByRole('list', { name: 'Runs on this branch' });
    expect(loadSessionOpenQuestions).toHaveBeenCalledWith(SESSION.id);
    const row = (await screen.findByRole('button', { name: /^Open Implementer/ })).closest('li');
    await within(row ?? document.body).findByRole('button', { name: 'Answer' });
  });

  it('does not load the open questions again once the store holds them', async () => {
    const loadSessionOpenQuestions = vi.fn(async () => undefined);
    useAppStore.setState({ loadSessionOpenQuestions });

    renderWork();

    await screen.findByRole('list', { name: 'Runs on this branch' });
    expect(loadSessionOpenQuestions).not.toHaveBeenCalled();
  });

  it('reads a run that waits on a question as the Answer verb with the question under its title', async () => {
    useAppStore.setState({
      sessionOpenQuestions: {
        [SESSION.id]: [questionOf({ id: 'on-dup', askerId: IMPLEMENTER.id })],
      },
    });

    renderWork();

    const row = (await screen.findByRole('button', { name: /^Open Implementer/ })).closest('li');
    expect(row?.textContent).toContain('Question on-dup');
    within(row ?? document.body).getByRole('button', { name: 'Answer' });
  });

  it('colors the badge for a run that needs you and counts it once with its question', async () => {
    useAppStore.setState({
      sessionOpenQuestions: {
        [SESSION.id]: [questionOf({ id: 'on-dup', askerId: IMPLEMENTER.id })],
      },
    });

    renderWork();

    await screen.findByRole('list', { name: 'Runs on this branch' });
    const badge = screen.getByRole('status');
    expect(badge.getAttribute('data-work-badge')).toBe('warning');
    expect(badge.textContent).toBe('1');
    expect(badge.getAttribute('title')).toMatch(/^1 run needs you/);
  });

  it('shows no badge number for a branch where nothing runs and nothing waits', async () => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION.id]: [
          anAgent({
            sessionId: SESSION.id,
            name: 'Finisher',
            mountId: DUP.id,
            status: 'completed',
          }),
        ],
      },
    });

    renderWork();

    const badge = await screen.findByRole('status');
    expect(badge.getAttribute('data-work-badge')).toBe('none');
    expect(badge.textContent).toBe('');
  });

  it('draws no Also on and no Open branch, since the tab already is the branch', async () => {
    renderWork();

    await screen.findByRole('list', { name: 'Runs on this branch' });
    expect(screen.queryAllByTestId('run-also-on')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Open branch' })).toBeNull();
  });

  it('says so when no run touched the branch', async () => {
    renderWork(THIRD);

    await screen.findByText('No runs on this branch yet');
    expect(screen.queryByRole('list', { name: 'Runs on this branch' })).toBeNull();
  });

  it('leads Back to the Runs tab from a run opened on it', async () => {
    useAppStore.getState().navigate({
      to: branchPlace({ sessionId: SESSION.id, mountPath: DUP.worktreePath, tab: 'work' }),
    });
    renderWork();

    fireEvent.click(await screen.findByRole('button', { name: /^Open Implementer/ }));
    cleanup();
    act(() => useAppStore.getState().up());

    const place = topPlaceOf();
    expect(place?.at === 'session' ? place.view.target : null).toMatchObject({
      kind: 'branch',
      tab: 'work',
      mountPath: DUP.worktreePath,
    });
  });
});

const AUTO_LEAD = anAgent({
  id: FIXTURE_ROOT,
  sessionId: SESSION.id,
  kind: 'auto',
  status: 'running',
});
const CHILD_ON_DUP = anAgent({
  id: brandId<AgentId>({ value: 'agent-on-dup' }),
  sessionId: SESSION.id,
  name: 'Implementer',
  parentAgentId: AUTO_LEAD.id,
  mountId: DUP.id,
});

describe('a Lead on the Runs tab', () => {
  beforeEach(() => {
    useAppStore.setState({
      sessionPhaseRuns: { [SESSION.id]: [AUTO_LEAD, CHILD_ON_DUP] },
      autoTreeViews: {
        [SESSION.id]: [
          aView({
            phase: 'delegating',
            delegations: [
              {
                ...aDelegation({ key: 'dup', role: 'implementer', state: 'running' }),
                childAgentId: CHILD_ON_DUP.id,
                target: { mountId: DUP.id },
              },
            ],
            rootAsk: 'Stop retried webhooks posting a second credit',
          }),
        ],
      },
    });
  });

  it('is a row like any run, with no tree and no section of its own', async () => {
    renderWork();

    const row = await screen.findByRole('button', { name: /^Open Stop retried/ });
    expect(row.closest('li')?.textContent).toContain('Running');
    expect(screen.queryByRole('tree')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Leads' })).toBeNull();
  });

  it('reads the Answer verb on the Lead row when a child of the Lead asked the question', async () => {
    useAppStore.setState({
      sessionOpenQuestions: {
        [SESSION.id]: [questionOf({ id: 'from-child', askerId: CHILD_ON_DUP.id })],
      },
      autoTreeViews: {
        [SESSION.id]: [
          aView({
            phase: 'delegating',
            delegations: [
              {
                ...aDelegation({ key: 'dup', role: 'implementer', state: 'paused' }),
                childAgentId: CHILD_ON_DUP.id,
                target: { mountId: DUP.id },
              },
            ],
            rootAsk: 'Stop retried webhooks posting a second credit',
          }),
        ],
      },
    });

    renderWork();

    const row = (await screen.findByRole('button', { name: /^Open Stop retried/ })).closest('li');
    expect(row?.textContent).toContain('Question from-child');
    within(row ?? document.body).getByRole('button', { name: 'Answer' });
  });

  it('leads Back from the Lead page to the Runs tab', async () => {
    useAppStore.getState().navigate({
      to: branchPlace({ sessionId: SESSION.id, mountPath: DUP.worktreePath, tab: 'work' }),
    });
    renderWork();

    fireEvent.click(await screen.findByRole('button', { name: /^Open Stop retried/ }));
    cleanup();
    act(() => useAppStore.getState().up());

    const place = topPlaceOf();
    expect(place?.at === 'session' ? place.view.target : null).toMatchObject({
      kind: 'branch',
      tab: 'work',
      mountPath: DUP.worktreePath,
    });
  });
});
