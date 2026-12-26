// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../features/chat/turn', async () =>
  (await import('../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../features/permissions/permissions', async () =>
  (await import('../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../features/providers/providers', async () =>
  (await import('../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../features/providers/routing', async () =>
  (await import('../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../features/budget/budget', async () =>
  (await import('../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../features/worktree/worktree', async () =>
  (await import('../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../shared/lib/repo', async () =>
  (await import('../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../features/plans/plans', async () =>
  (await import('../../store/storyHarness')).plansModuleMock(),
);

import { cleanup, render, screen } from '@testing-library/react';
import { AUTO_SEED_ROOT, AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { insertArtifact } from '@goodboy/db';
import {
  brandId,
  type ArtifactId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { approveAutoPlan } from '../../features/auto/plan/approveAutoPlan';
import { LeadPage } from '../../features/session/components/LeadPage';
import { ToastProvider } from '../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { readAutoTreeViews } from '../../store/slices/auto-view/readAutoTreeViews';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  type RuntimeWorld,
} from '../../store/runtime/auto/testing/runtimeWorld';

const GOAL = 'Fix the second credit on a retry';
const LOOKS_FIRST = 'A Scout looks for the cause.';
const ANSWER = 'Return the original credit';
const ASKS = 'Found it. What should a repeated webhook return?';
const PLANNER_FIRST = 'A Planner goes first.';
const PRESENTS_PLAN = 'The plan is ready. Approve it and I start.';
const STARTS_WORK = 'Plan approved. The Implementer starts now.';

const PLAN_ID = brandId<ArtifactId>({ value: 'plan-retry-safe' });
const PLAN_SOURCE = '# Plan\n\n## Steps\n\n- 1 Build the key once: src/credit.ts';
const PLAN_TEXT = 'The plan is written.\n<<step-done id="agent-planner">>';

type TextParams = {
  readonly text: string;
};

type SayParams = TextParams & {
  readonly origin?: 'operator' | 'answers';
};

type WorldParams = {
  readonly world: RuntimeWorld;
};

const storePlan = async ({ world }: WorldParams): Promise<void> => {
  const { db } = world.state.world;
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('the Planner never started');
  }
  await db.execute(
    'INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, ?, ?, ?)',
    [turn.childAgentId, AUTO_SEED_SESSION, 1, 'Planner', 'completed'],
  );
  await insertArtifact({
    db,
    input: {
      id: PLAN_ID,
      sessionId: AUTO_SEED_SESSION,
      agentId: turn.childAgentId,
      sourceTurnId: brandId<ProviderRunId>({ value: turn.runId }),
      kind: 'plan',
      schemaVersion: 1,
      title: 'Retry-safe credits',
      sourceFormat: 'markdown',
      sourceText: PLAN_SOURCE,
      metadata: {},
    },
  });
};

const later = ({ world }: WorldParams): void => world.state.world.clock.advance({ ms: 1_000 });

const recorderOf = ({ world }: WorldParams) => {
  const events: TurnEvent[] = [];
  let read = 0;
  const now = (): IsoDateTime =>
    brandId<IsoDateTime>({ value: new Date(world.state.world.clock.now()).toISOString() });
  const deliveries = (): void => {
    for (const turn of world.state.ports.autoTurns.slice(read)) {
      later({ world });
      events.push({
        kind: 'user_text',
        runId: brandId<ProviderRunId>({ value: turn.runId }),
        text: turn.text,
        deliveredBy: 'auto',
        ...(turn.rowIds !== undefined && { outboxIds: turn.rowIds }),
        at: now(),
      });
    }
    read = world.state.ports.autoTurns.length;
  };
  return {
    events,
    say: async ({ text, origin = 'operator' }: SayParams): Promise<void> => {
      later({ world });
      const outcome = await world.runtime.say({
        treeId: world.treeId,
        text,
        origin,
        ...(origin === 'operator' && { userText: text }),
      });
      events.push({
        kind: 'operator_text',
        runId: brandId<ProviderRunId>({ value: 'run-echo' }),
        text,
        ...(outcome.kind === 'queued' && { outboxId: outcome.rowId }),
        at: now(),
      });
      await world.runtime.settled();
      deliveries();
    },
    replies: async ({ text }: TextParams): Promise<void> => {
      later({ world });
      const runId = world.state.ports.autoTurns.at(-1)?.runId ?? '';
      events.push({
        kind: 'assistant_text',
        runId: brandId<ProviderRunId>({ value: runId }),
        delta: text,
        at: now(),
      });
      later({ world });
      await autoTurnEnds({ world, text });
      deliveries();
    },
    childEnds: async ({ text }: TextParams): Promise<void> => {
      later({ world });
      await storePlan({ world });
      await childTurnEnds({ world, index: 0, text });
      deliveries();
    },
  };
};

type Recorder = ReturnType<typeof recorderOf>;

type DelegateParams = WorldParams & {
  readonly requestId: string;
  readonly role: string;
  readonly artifacts?: ReadonlyArray<string>;
};

const delegate = ({ world, requestId, role, artifacts }: DelegateParams) => {
  later({ world });
  return autoDelegates({
    world,
    requestId,
    spec: {
      children: [
        {
          role,
          task: `the work of the ${role}`,
          reason: 'the owner asked',
          mount: 'mount-ledger-core',
          ...(artifacts !== undefined && { artifacts }),
        },
      ],
    },
  });
};

const planWaits = async (): Promise<Readonly<{ world: RuntimeWorld; chat: Recorder }>> => {
  const world = await makeRuntimeWorld({ database: storySqlite() });
  const chat = recorderOf({ world });
  await chat.say({ text: GOAL });
  await delegate({ world, requestId: 'request-plan', role: 'planner' });
  await chat.replies({ text: PLANNER_FIRST });
  await chat.childEnds({ text: PLAN_TEXT });
  await chat.replies({ text: PRESENTS_PLAN });
  return { world, chat };
};

const approve = async ({
  world,
  chat,
}: WorldParams & { readonly chat: Recorder }): Promise<void> => {
  await approveAutoPlan({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
    rootAgentId: AUTO_SEED_ROOT,
    artifactId: PLAN_ID,
    expectedRevision: 1,
    send: ({ content }) => chat.say({ text: content }),
    onWritten: async () => undefined,
  });
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({});
});

afterEach(cleanup);

type ShowParams = WorldParams & {
  readonly chat: Recorder;
  readonly until: string;
};

const show = async ({ world, chat, until }: ShowParams): Promise<void> => {
  const views = await readAutoTreeViews({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
  });
  const session = aSession({ id: AUTO_SEED_SESSION, goal: GOAL });
  const lead = anAgent({ id: AUTO_SEED_ROOT, sessionId: AUTO_SEED_SESSION, kind: 'auto' });
  useAppStore.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [lead] },
    autoTreeViews: { [session.id]: views },
    transcripts: { [lead.id]: [...chat.events] },
    loadAutoTrees: async () => undefined,
    loadPhaseTemplates: async () => undefined,
  });
  render(
    <ToastProvider>
      <LeadPage session={session} agent={lead} isChatActive onBack={() => undefined} />
    </ToastProvider>,
  );
  await screen.findByText(until);
};

const orderOf = (texts: ReadonlyArray<string>): ReadonlyArray<string> => {
  const page = document.querySelector('[data-scroll-content]')?.textContent ?? '';
  const missing = texts.filter((text) => !page.includes(text));
  expect(missing).toEqual([]);
  return [...texts].sort((first, second) => page.indexOf(first) - page.indexOf(second));
};

describe('journey: the chat of a run tells the plan in the order it happened', () => {
  it('asks for the plan under the reply that presents it, and nothing comes after', async () => {
    const run = await planWaits();
    await show({ ...run, until: PRESENTS_PLAN });
    expect(document.querySelector('[data-page-header]')?.textContent).toContain('Needs approval');

    const told = [GOAL, 'the work of the planner', PRESENTS_PLAN, 'Approve the plan?'];
    expect(orderOf([...told].reverse())).toEqual(told);
  });

  it('shows the agents of your answer under it, not with those that ran before', async () => {
    const world = await makeRuntimeWorld({ database: storySqlite() });
    const chat = recorderOf({ world });
    await chat.say({ text: GOAL });
    await delegate({ world, requestId: 'request-look', role: 'scout' });
    await chat.replies({ text: LOOKS_FIRST });
    await chat.replies({ text: ASKS });
    await chat.say({ text: ANSWER, origin: 'answers' });
    await delegate({ world, requestId: 'request-plan', role: 'planner' });
    await chat.replies({ text: PLANNER_FIRST });
    await show({ world, chat, until: PLANNER_FIRST });

    const told = [GOAL, 'the work of the scout', ANSWER, 'the work of the planner'];
    expect(orderOf([...told].reverse())).toEqual(told);
  });

  it('keeps the approval above the reply it started and the work that followed', async () => {
    const run = await planWaits();
    await approve(run);
    await delegate({
      world: run.world,
      requestId: 'request-build',
      role: 'implementer',
      artifacts: [String(PLAN_ID)],
    });
    await run.chat.replies({ text: STARTS_WORK });
    await show({ ...run, until: STARTS_WORK });

    const told = [
      GOAL,
      'Planned it',
      'You approved the plan',
      STARTS_WORK,
      'the work of the implementer',
    ];
    expect(orderOf([...told].reverse())).toEqual(told);
  });
});
