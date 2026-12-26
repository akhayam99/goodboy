// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => undefined),
  emit: vi.fn(async () => undefined),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  DEFAULT_WORKFLOW_RULES,
  brandId,
  type Agent,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
  type StepId,
  type Workflow,
  type WorkflowId,
  type WorkflowRun,
  type WorkflowRunId,
} from '@goodboy/types';
import { STORY_NOW } from '../../store/storyHarness';
import { anAgent } from '@goodboy/types/testing';
import { HOME_PLACE, agentPlace, sessionPlace } from '../../store/slices/navigation/place';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import type { SessionView } from '../../store/slices/navigation/types';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import {
  WAIT,
  boot,
  installNavigationHooks,
  installStoryBridge,
  pressBoardKey,
  settle,
  useAppStore,
} from '../surfaces/navigation-flows/harness';

installNavigationHooks();
installStoryBridge();

const LEAD = brandId<AgentId>({ value: 'agent-lead-ledger-core' });
const CHILD = brandId<AgentId>({ value: 'agent-child-ledger-core' });
const GRANDCHILD = brandId<AgentId>({ value: 'agent-grandchild-ledger-core' });
const OLDER_STEP = brandId<AgentId>({ value: 'agent-older-step-ledger-core' });
const QUESTION_ID = brandId<OpenQuestionId>({ value: 'question-ledger-rounding' });
const QUESTION_TEXT = 'Round the ledger-core totals per line or per invoice?';
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-10-05T09:00:00.000Z' });

type SeedParams = {
  readonly sessionId: SessionId;
};

const agentsOf = ({ sessionId }: SeedParams): ReadonlyArray<Agent> => [
  anAgent({
    id: LEAD,
    sessionId,
    kind: 'auto',
    name: 'Release checks for ledger-core',
    status: 'running',
  }),
  anAgent({
    id: CHILD,
    sessionId,
    kind: 'implementer',
    name: 'Post one credit per retry',
    status: 'running',
    parentAgentId: LEAD,
  }),
  anAgent({
    id: GRANDCHILD,
    sessionId,
    kind: 'scout',
    name: 'Read the retry handler',
    status: 'running',
    parentAgentId: CHILD,
  }),
  anAgent({
    id: OLDER_STEP,
    sessionId,
    kind: 'implementer',
    name: 'Fix the rounding step',
    status: 'completed',
    stepId: brandId<StepId>({ value: 'step-older-rounding' }),
  }),
];

const seedRun = ({ sessionId }: SeedParams): void => {
  const question: OpenQuestion = {
    id: QUESTION_ID,
    sessionId,
    text: QUESTION_TEXT,
    suggestedAnswers: ['Per line', 'Per invoice'],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: ASKED_AT,
    createdByAgentId: CHILD,
  };
  act(() => {
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [sessionId]: [...(state.sessionPhaseRuns[sessionId] ?? []), ...agentsOf({ sessionId })],
      },
      agentKindOverride: { ...state.agentKindOverride, [LEAD]: 'auto' },
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [sessionId]: [question] },
      answerOpenQuestions: vi.fn(async () => undefined),
    }));
  });
};

const WORKFLOW_ID = brandId<WorkflowId>({ value: 'workflow-settle-ledger-core' });
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-settle-ledger-core' });
const RUN_STEP = brandId<AgentId>({ value: 'agent-run-step-ledger-core' });
const RUN_STEP_ID = brandId<StepId>({ value: 'step-settle-ledger-core' });

const runPage = ({ sessionId }: SeedParams) =>
  sessionPlace({ sessionId, lens: 'workflows', target: { kind: 'run', runId: RUN_ID } });

const seedPresetRun = ({ sessionId }: SeedParams): void => {
  const state = useAppStore.getState();
  const session = state.sessions.find((candidate) => candidate.id === sessionId);
  if (session === undefined) {
    throw new Error('the seed has no session');
  }
  const { workspaceId } = session;
  const workflow: Workflow = {
    id: WORKFLOW_ID,
    workspaceId,
    name: 'Settle the ledger',
    description: '',
    steps: [
      { id: RUN_STEP_ID, workflowId: WORKFLOW_ID, ordinal: 0, name: 'Settle', promptPrefix: '' },
    ],
    createdAt: STORY_NOW,
    updatedAt: STORY_NOW,
  };
  const run: WorkflowRun = {
    id: RUN_ID,
    workflowId: WORKFLOW_ID,
    ordinal: session.workflowRuns.length,
    currentStep: 0,
    autoRun: false,
    triggerMode: 'immediate',
    executionMode: 'static',
    rulesSnapshot: DEFAULT_WORKFLOW_RULES,
  };
  const step: Agent = anAgent({
    id: RUN_STEP,
    sessionId,
    kind: 'implementer',
    name: 'Settle',
    status: 'running',
    workflowRunId: RUN_ID,
    stepId: RUN_STEP_ID,
  });
  act(() => {
    useAppStore.setState((current) => ({
      phaseTemplates: { ...current.phaseTemplates, [workspaceId]: [workflow] },
      sessions: current.sessions.map((candidate) =>
        candidate.id === sessionId
          ? { ...candidate, workflowRuns: [...candidate.workflowRuns, run] }
          : candidate,
      ),
      sessionPhaseRuns: {
        ...current.sessionPhaseRuns,
        [sessionId]: [...(current.sessionPhaseRuns[sessionId] ?? []), step],
      },
    }));
  });
};

const placeNow = () => captureLocation({ state: useAppStore.getState() }).place;

const selectedTab = (): string | null => {
  const tabs = screen.queryByRole('tablist', { name: 'Session pages' });
  const selected =
    tabs === null
      ? undefined
      : within(tabs)
          .getAllByRole('tab')
          .find((tab) => tab.getAttribute('aria-selected') === 'true');
  return selected === undefined ? null : (selected.textContent ?? '').replace(/\d+$/, '');
};

const LONG_SETTLE_ROUNDS = 12;

type BackParams = {
  readonly word: string;
  readonly lands: Partial<SessionView>;
};

const pressBack = async ({ word, lands }: BackParams): Promise<void> => {
  const back = await screen.findByRole('button', { name: `Back to ${word}` }, WAIT);
  await userEvent.setup({ pointerEventsCheck: 0 }).click(back);
  await settle(LONG_SETTLE_ROUNDS);
  expect(placeNow()).toMatchObject({ at: 'session', view: lands });
};

const OVERVIEW_BACK: BackParams = {
  word: 'Overview',
  lands: { lens: null, target: null, agentId: null },
};

type OpenParams = SeedParams & {
  readonly agentId: AgentId;
};

const openAgent = async ({ sessionId, agentId }: OpenParams): Promise<void> => {
  act(() => {
    useAppStore.getState().navigate({ to: agentPlace({ sessionId, agentId }) });
  });
  await settle(LONG_SETTLE_ROUNDS);
  expect(placeNow()).toMatchObject({ at: 'session', view: { agentId } });
};

const forwardTo = async ({ agentId }: { readonly agentId: AgentId }): Promise<void> => {
  act(() => useAppStore.getState().forward());
  await settle(LONG_SETTLE_ROUNDS);
  expect(placeNow()).toMatchObject({ at: 'session', view: { agentId } });
};

const startOnOverview = async (): Promise<SessionId> => {
  const { sessionId } = await boot({ seed: 'pr' });
  seedRun({ sessionId });
  act(() => {
    useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
  });
  await settle();
  return sessionId;
};

const WINDOW_RECT = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  right: 1280,
  bottom: 800,
  width: 1280,
  height: 800,
};

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    ...WINDOW_RECT,
    toJSON: () => WINDOW_RECT,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('journey: the back button inside a run lands on the page it names, with the pane motion of a real window', () => {
  it('from the Lead page opened from Runs, and Forward returns to the Lead', async () => {
    const sessionId = await startOnOverview();
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    await user.click(
      within(await screen.findByRole('tablist', { name: 'Session pages' })).getByRole('tab', {
        name: /^Runs/,
      }),
    );
    await settle(LONG_SETTLE_ROUNDS);
    await user.click(await screen.findByLabelText(/^Open .*, Lead,/, {}, WAIT));
    await settle(LONG_SETTLE_ROUNDS);
    expect(placeNow()).toMatchObject({ at: 'session', view: { agentId: LEAD } });

    await pressBack({ word: 'Runs', lands: { lens: 'workflows', agentId: null } });
    await forwardTo({ agentId: LEAD });
  });

  it('from a step of a run whose page is gone, and Forward returns to the step', async () => {
    const sessionId = await startOnOverview();
    seedPresetRun({ sessionId });
    act(() => {
      useAppStore.getState().navigate({ to: runPage({ sessionId }) });
    });
    await settle(LONG_SETTLE_ROUNDS);
    expect(placeNow()).toEqual(sessionPlace({ sessionId }));

    await openAgent({ sessionId, agentId: RUN_STEP });
    await pressBack(OVERVIEW_BACK);
    await forwardTo({ agentId: RUN_STEP });
  });

  it.each([
    ['a step agent of the live run', CHILD],
    ['a child agent two levels down', GRANDCHILD],
    ['a step of an older read only run', OLDER_STEP],
  ] as const)('from %s, and Forward returns to it', async (_label, agentId) => {
    const sessionId = await startOnOverview();
    await openAgent({ sessionId, agentId });

    await pressBack(OVERVIEW_BACK);
    await forwardTo({ agentId });
  });

  it('from a run opened through the Board', async () => {
    const sessionId = await startOnOverview();
    const cardSelector = `article[data-select-id="${sessionId}"]`;
    let hasLaneCard = false;
    const watcher = new MutationObserver(() => {
      hasLaneCard = hasLaneCard || document.querySelector(cardSelector) !== null;
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    await pressBoardKey();
    await settle(LONG_SETTLE_ROUNDS);
    watcher.disconnect();
    expect(hasLaneCard).toBe(false);
    expect(document.querySelector(cardSelector)).toBeNull();
    const card = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(`[data-needs-you-card="${sessionId}"]`);
      if (found === null) {
        throw new Error('the Board has no Needs you card for the session');
      }
      return found;
    }, WAIT);
    await userEvent.setup({ pointerEventsCheck: 0 }).click(card);
    await settle();
    await openAgent({ sessionId, agentId: CHILD });

    await pressBack(OVERVIEW_BACK);
    await forwardTo({ agentId: CHILD });
  });

  it('leaves no old card in a lane when the reason arrives behind another page', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    const cardSelector = `article[data-select-id="${sessionId}"]`;
    expect(document.querySelector(cardSelector)).not.toBeNull();
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
    });
    await settle(LONG_SETTLE_ROUNDS);
    seedRun({ sessionId });

    expect(document.querySelector(cardSelector)).toBeNull();
    expect(document.querySelector(`[data-needs-you-card="${sessionId}"]`)).not.toBeNull();
    let hasLaneCard = false;
    const watcher = new MutationObserver(() => {
      hasLaneCard = hasLaneCard || document.querySelector(cardSelector) !== null;
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    await pressBoardKey();
    await settle(LONG_SETTLE_ROUNDS);
    watcher.disconnect();
    expect(hasLaneCard).toBe(false);
  });

  it('from the agent a Home Needs you row opened', async () => {
    const sessionId = await startOnOverview();
    act(() => {
      useAppStore.getState().navigate({ to: HOME_PLACE });
    });
    await settle(LONG_SETTLE_ROUNDS);
    const session = useAppStore.getState().sessions.find((candidate) => candidate.id === sessionId);
    const title = session === undefined ? '' : sessionTitle({ session });
    const row = await screen.findByRole(
      'button',
      { name: (name) => name.startsWith(`Open ${title},`) },
      WAIT,
    );
    await userEvent.setup({ pointerEventsCheck: 0 }).click(row);
    await settle(LONG_SETTLE_ROUNDS);
    const opened = placeNow();
    expect(opened.at).toBe('session');

    await pressBack({ word: 'Lead', lands: { agentId: LEAD } });
    act(() => useAppStore.getState().forward());
    await settle(LONG_SETTLE_ROUNDS);
    expect(placeNow()).toEqual(opened);
  });

  it('from a deep link into a run with no history', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    seedRun({ sessionId });
    const location = captureLocation({ state: useAppStore.getState() });
    await act(async () => {
      await useAppStore.getState().restoreLocation({
        location: { ...location, place: sessionPlace({ sessionId, agentId: GRANDCHILD }) },
      });
    });
    await settle(LONG_SETTLE_ROUNDS);
    expect(placeNow()).toMatchObject({ at: 'session', view: { agentId: GRANDCHILD } });

    await pressBack({ word: 'Implementer', lands: { agentId: CHILD } });
    await forwardTo({ agentId: GRANDCHILD });
  });

  it('from a deep link to a run page that is gone, with no history', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    seedRun({ sessionId });
    seedPresetRun({ sessionId });
    const location = captureLocation({ state: useAppStore.getState() });
    await act(async () => {
      await useAppStore.getState().restoreLocation({
        location: { ...location, place: runPage({ sessionId }) },
      });
    });
    await settle(LONG_SETTLE_ROUNDS);
    expect(placeNow()).toEqual(sessionPlace({ sessionId }));

    await openAgent({ sessionId, agentId: RUN_STEP });
    await pressBack(OVERVIEW_BACK);
    await forwardTo({ agentId: RUN_STEP });
  });
});
