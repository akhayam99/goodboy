// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { autoBudgetPromptLine } from '@goodboy/core/auto';
import { getAutoTree, insertWorkspace } from '@goodboy/db';
import { type Agent, type AutoTreeId, type Session, type SessionId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { makeAutoRuntime } from '../../../store/runtime/auto/makeAutoRuntime';
import { startAutoTree } from '../../../store/runtime/auto/startAutoTrees';
import {
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyTurnStream,
  importStore,
  openStorySqlite,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { SpendBoxFromStore } from '../testing/SpendBoxFromStore';
import { AUTO_LIMIT_COPY } from './autoLimitCopy';
import { leadLimitFiguresOf } from './leadLimitFiguresOf';
import { spentOfLimitTextOf } from './spentOfLimitTextOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../features/chat/turn', async () =>
  (await import('../../../store/storyHarness')).turnModuleMock(),
);
vi.mock('../../../features/permissions/permissions', async () =>
  (await import('../../../store/storyHarness')).permissionsModuleMock(),
);
vi.mock('../../../features/providers/providers', async () =>
  (await import('../../../store/storyHarness')).providersModuleMock(),
);
vi.mock('../../../features/providers/routing', async () =>
  (await import('../../../store/storyHarness')).routingModuleMock(),
);
vi.mock('../../../features/budget/budget', async () =>
  (await import('../../../store/storyHarness')).budgetModuleMock(),
);
vi.mock('../../../features/worktree/worktree', async () =>
  (await import('../../../store/storyHarness')).worktreeModuleMock(),
);
vi.mock('../../../shared/lib/repo', async () =>
  (await import('../../../store/storyHarness')).repoModuleMock(),
);
vi.mock('../../../features/plans/plans', async () =>
  (await import('../../../store/storyHarness')).plansModuleMock(),
);

const workspace = buildStoryWorkspace({
  id: nextWorkspaceId(),
  name: 'Harborline',
  slug: 'harborline',
});

const RESERVATION_ID = 'reservation-ledger-export';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

type World = Readonly<{
  session: Session;
  sessionId: SessionId;
  rootAgent: Agent;
  treeId: AutoTreeId;
}>;

type SpentParams = {
  readonly world: World;
  readonly usd: number;
};

const spend = async ({ world, usd }: SpentParams): Promise<void> => {
  const db = storySqlite();
  await db.execute('DELETE FROM auto_reservations WHERE id = ?', [RESERVATION_ID]);
  await db.execute(
    `INSERT INTO auto_reservations (
      id, tree_id, owner_kind, owner_id, reserved_usd, state, actual_usd, cost_known,
      created_at, updated_at
    ) VALUES (?, ?, 'aux', 'aux-ledger-export', ?, 'reconciled', ?, 1, ?, ?)`,
    [RESERVATION_ID, world.treeId, usd, usd, Date.now(), Date.now()],
  );
  await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
};

type CapParams = {
  readonly world: World;
  readonly usd: number;
};

const capOf = async ({ world }: Pick<CapParams, 'world'>): Promise<number | null> =>
  (await getAutoTree({ db: storySqlite(), treeId: world.treeId }))?.capUsd ?? null;

const setCap = async ({ world, usd }: CapParams): Promise<void> => {
  await storySqlite().execute('UPDATE auto_trees SET cap_usd = ? WHERE id = ?', [
    usd,
    world.treeId,
  ]);
  await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
};

const boot = async (): Promise<World> => {
  const db = storySqlite();
  const { session } = await useAppStore.getState().createSession({
    workspaceId: workspace.id,
    goal: 'Ship the Harborline ledger export',
    firstAgentKind: 'generic',
  });
  const [agent] = useAppStore.getState().sessionPhaseRuns[session.id] ?? [];
  if (agent === undefined) {
    throw new Error('createSession left no agent');
  }
  await vi.waitFor(() =>
    expect(['running', 'starting']).not.toContain(
      useAppStore.getState().agentTurnState[agent.id]?.kind,
    ),
  );
  await db.execute("UPDATE agents SET kind = 'auto' WHERE id = ?", [agent.id]);
  useAppStore.setState((state) => ({
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      [session.id]: (state.sessionPhaseRuns[session.id] ?? []).map((candidate) =>
        candidate.id === agent.id ? { ...candidate, kind: 'auto' } : candidate,
      ),
    },
  }));
  const runtime = makeAutoRuntime({
    db,
    getState: useAppStore.getState,
    announceArtifacts: async () => undefined,
  });
  const started = await startAutoTree({
    ctx: runtime.ctx,
    agent: { agentId: agent.id, sessionId: session.id, workspaceId: String(workspace.id) },
    sessionCapUsd: () => null,
    workspaceLimitUsd: async () => null,
  });
  await db.execute("UPDATE auto_trees SET phase = 'answering' WHERE id = ?", [started.tree.id]);
  const world: World = {
    session,
    sessionId: session.id,
    rootAgent: useAppStore.getState().sessionPhaseRuns[session.id]?.[0] ?? agent,
    treeId: started.tree.id,
  };
  await setCap({ world, usd: 100 });
  return world;
};

const showBox = (world: World) =>
  render(<SpendBoxFromStore session={world.session} rootAgent={world.rootAgent} />);

const noticesOf = (): ReadonlyArray<Element> => [
  ...document.querySelectorAll('[data-lead-budget]'),
];

const noticeOf = async (): Promise<HTMLElement> =>
  waitFor(() => {
    const [notice] = noticesOf();
    if (!(notice instanceof HTMLElement)) {
      throw new Error('no budget notice');
    }
    return notice;
  });

const openSpend = async (): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole('button', { name: /^Spent / }));
  return screen.findByRole('dialog', { name: 'Spend' });
};

type PhaseParams = {
  readonly world: World;
  readonly phase: string;
};

const setPhase = async ({ world, phase }: PhaseParams): Promise<void> => {
  await storySqlite().execute('UPDATE auto_trees SET phase = ? WHERE id = ?', [
    phase,
    world.treeId,
  ]);
  await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
};

const holdLoads = () => {
  const load = useAppStore.getState().loadAutoTrees;
  let open: () => void = () => undefined;
  const gate = new Promise<void>((done) => {
    open = done;
  });
  useAppStore.setState({
    loadAutoTrees: async (params) => {
      await gate;
      return load(params);
    },
  });
  return () => {
    open();
    useAppStore.setState({ loadAutoTrees: load });
  };
};

beforeEach(async () => {
  await resetStoryStore();
  await insertWorkspace({ db: await openStorySqlite(), workspace });
  useAppStore.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    projects: [],
    sessions: [],
    archivedSessions: {},
    ...connectedAnthropicState(),
  });
  stubStoryInvoke({ workspaces_with_unread: [] });
  storySpies.runTurn.mockImplementation(() => emptyTurnStream());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the budget row above the text and useLeadBudgetRaise, on the real store and database', () => {
  it('says what is left near the limit, with one Raise', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);

    const notice = await noticeOf();
    expect(within(notice).getByRole('status').textContent).toBe('$1.90 left of $100.00');
    expect(within(notice).getAllByRole('button')).toHaveLength(1);
    within(notice).getByRole('button', { name: 'Raise to $125.00' });
  });

  it('draws nothing while the budget is comfortable, without a limit, or over', async () => {
    const world = await boot();
    await spend({ world, usd: 50 });
    showBox(world);
    await screen.findByRole('button', { name: 'Spent $50.00 of $100.00' });
    expect(noticesOf()).toHaveLength(0);

    await spend({ world, usd: 98.1 });
    await noticeOf();
    await setPhase({ world, phase: 'stopped' });
    await waitFor(() => expect(noticesOf()).toHaveLength(0));

    await setPhase({ world, phase: 'answering' });
    await noticeOf();
    await storySqlite().execute('UPDATE auto_trees SET cap_usd = NULL WHERE id = ?', [
      world.treeId,
    ]);
    await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
    await screen.findByRole('button', { name: 'Spent $98.10' });
    expect(noticesOf()).toHaveLength(0);
  });

  it('says Paused at the limit once a waiting run has nothing left', async () => {
    const world = await boot();
    await spend({ world, usd: 100 });
    await setPhase({ world, phase: 'waiting' });
    showBox(world);

    const notice = await noticeOf();
    expect(notice.getAttribute('data-lead-budget')).toBe('limit');
    expect(within(notice).getByRole('status').textContent).toBe('Paused at the $100.00 limit');
    expect(screen.getAllByRole('button', { name: /^Raise to / })).toHaveLength(1);
  });

  it('never says Paused of a run at rest, only that nothing is left', async () => {
    const world = await boot();
    await spend({ world, usd: 100 });
    showBox(world);

    const notice = await noticeOf();
    expect(within(notice).getByRole('status').textContent).toBe('Nothing left of $100.00');
  });

  it('writes the raise, then the row goes and the chip shows the new limit', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    const release = holdLoads();

    fireEvent.click(await screen.findByRole('button', { name: 'Raise to $125.00' }));

    await waitFor(async () => expect(await capOf({ world })).toBe(125));
    screen.getByRole('button', { name: 'Spent $98.10 of $100.00' });
    release();
    await screen.findByRole('button', { name: 'Spent $98.10 of $125.00' });
    expect(noticesOf()).toHaveLength(0);
  });

  it('raises past what is already spent when agents went over the limit', async () => {
    const world = await boot();
    await spend({ world, usd: 160 });
    await setPhase({ world, phase: 'waiting' });
    showBox(world);

    fireEvent.click(await screen.findByRole('button', { name: 'Raise to $175.00' }));

    await waitFor(async () => expect(await capOf({ world })).toBe(175));
  });

  it('keeps the old limit and says why when another window changed it, then retries', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    const raise = await screen.findByRole('button', { name: 'Raise to $125.00' });
    await storySqlite().execute('UPDATE auto_trees SET cap_usd = 100.5 WHERE id = ?', [
      world.treeId,
    ]);

    fireEvent.click(raise);

    const notice = await noticeOf();
    await within(notice).findByText(AUTO_LIMIT_COPY.stale);
    expect(await capOf({ world })).toBe(100.5);

    fireEvent.click(await screen.findByRole('button', { name: /^Raise to / }));
    await waitFor(() => expect(noticesOf()).toHaveLength(0));
    expect(await capOf({ world })).toBeGreaterThan(100.5);
  });

  it('puts the session limit first, and leaves the budget as it was', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    useAppStore.setState({
      sessionBudgets: {
        [world.sessionId]: {
          sessionId: world.sessionId,
          softCapUsd: 110,
          onExceed: 'pause',
          warnRatio: 0.8,
        },
      },
    });
    showBox(world);

    fireEvent.click(await screen.findByRole('button', { name: 'Raise to $125.00' }));

    await screen.findByText('The session limit is $110.00 and comes first. Raise it first.');
    expect(await capOf({ world })).toBe(100);
  });

  it('puts the old budget back on Undo, and skips Undo when the budget moved again', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    fireEvent.click(await screen.findByRole('button', { name: 'Raise to $125.00' }));
    await waitFor(() => expect(useAppStore.getState().undoStack).toHaveLength(1));
    expect(await capOf({ world })).toBe(125);

    await useAppStore.getState().undoLastOperation();
    expect(await capOf({ world })).toBe(100);

    fireEvent.click(await screen.findByRole('button', { name: 'Raise to $125.00' }));
    await waitFor(() => expect(useAppStore.getState().undoStack).toHaveLength(1));
    await setCap({ world, usd: 140 });
    await useAppStore.getState().undoLastOperation();
    expect(await capOf({ world })).toBe(140);
  });
});

describe('the other steps, in the popover of the chip', () => {
  it('offers three steps and a box for another amount', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    const popover = await openSpend();

    for (const step of ['$25.00', '$50.00', '$100.00']) {
      within(popover).getByRole('button', { name: `Raise budget by ${step}` });
    }
    within(popover).getByRole('textbox', { name: 'New budget in dollars' });
  });

  it('refuses an amount that is not above the limit, and rounds to cents before it saves', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    const popover = await openSpend();
    const input = within(popover).getByRole('textbox', { name: 'New budget in dollars' });
    const set = within(popover).getByRole('button', { name: 'Set budget' });

    for (const value of ['90', '100.001']) {
      fireEvent.change(input, { target: { value } });
      expect(set).toHaveProperty('disabled', true);
      within(popover).getByText('Enter an amount over $100.00.');
    }

    fireEvent.change(input, { target: { value: '150,501' } });
    fireEvent.click(set);

    await waitFor(async () => expect(await capOf({ world })).toBe(150.5));
    await screen.findByRole('button', { name: 'Spent $98.10 of $150.50' });
  });

  it('shows busy on the pressed step only and disables the others while it saves', async () => {
    const world = await boot();
    await spend({ world, usd: 98.1 });
    showBox(world);
    const popover = await openSpend();
    const release = holdLoads();

    const pressed = within(popover).getByRole('button', { name: 'Raise budget by $25.00' });
    fireEvent.click(pressed);

    await waitFor(() => expect(pressed.getAttribute('aria-busy')).toBe('true'));
    const other = within(popover).getByRole('button', { name: 'Raise budget by $50.00' });
    expect(other.getAttribute('aria-busy')).toBeNull();
    expect(other).toHaveProperty('disabled', true);
    release();
    await waitFor(() => expect(noticesOf()).toHaveLength(0));
  });
});

type ReservationParams = {
  readonly world: World;
  readonly id: string;
  readonly ownerKind: 'auto_turn' | 'attempt';
  readonly state: 'reconciled' | 'reserved' | 'released';
  readonly usd: number;
};

const reserve = async ({ world, id, ownerKind, state, usd }: ReservationParams): Promise<void> => {
  const isSettled = state === 'reconciled';
  await storySqlite().execute(
    `INSERT INTO auto_reservations (
      id, tree_id, owner_kind, owner_id, reserved_usd, state, actual_usd, cost_known,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      world.treeId,
      ownerKind,
      id,
      usd,
      state,
      isSettled ? usd : null,
      isSettled ? 1 : null,
      Date.now(),
      Date.now(),
    ],
  );
};

const budgetOf = (world: World) =>
  useAppStore.getState().autoTreeViews[world.sessionId]?.[0]?.budget ?? null;

describe('the figures of the Lead budget, from one ledger', () => {
  it('counts every settled Lead turn and every settled agent run, and only those', async () => {
    const world = await boot();
    await reserve({ world, id: 'turn-1', ownerKind: 'auto_turn', state: 'reconciled', usd: 0.4 });
    await reserve({ world, id: 'turn-2', ownerKind: 'auto_turn', state: 'reconciled', usd: 0.1 });
    await reserve({ world, id: 'run-1', ownerKind: 'attempt', state: 'reconciled', usd: 2 });
    await reserve({ world, id: 'turn-gone', ownerKind: 'auto_turn', state: 'released', usd: 5 });
    await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });

    expect(budgetOf(world)?.spentUsd).toBe(2.5);
  });

  it('keeps reserved apart from spent and takes both off what is left', async () => {
    const world = await boot();
    await reserve({ world, id: 'turn-1', ownerKind: 'auto_turn', state: 'reconciled', usd: 98.84 });
    await reserve({ world, id: 'turn-2', ownerKind: 'auto_turn', state: 'reserved', usd: 0.5 });
    await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });

    expect(budgetOf(world)).toMatchObject({
      capUsd: 100,
      spentUsd: 98.84,
      reservedUsd: 0.5,
      remainingUsd: 0.66,
    });
  });

  it('only grows from turn to turn and on a reload, never resetting on a request', async () => {
    const world = await boot();
    const seen: Array<number> = [];
    for (const [index, usd] of [0.39, 1.04, 0.13].entries()) {
      await reserve({
        world,
        id: `turn-${index}`,
        ownerKind: 'auto_turn',
        state: 'reconciled',
        usd,
      });
      await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
      seen.push(budgetOf(world)?.spentUsd ?? -1);
    }
    useAppStore.setState({ autoTreeViews: {} });
    await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
    seen.push(budgetOf(world)?.spentUsd ?? -1);

    expect(seen).toEqual([0.39, 1.43, 1.56, 1.56]);
  });

  it('says the same figures in the chip text, the popover list and the Lead prompt line', async () => {
    const world = await boot();
    await reserve({ world, id: 'turn-1', ownerKind: 'auto_turn', state: 'reconciled', usd: 98.84 });
    await reserve({ world, id: 'turn-2', ownerKind: 'auto_turn', state: 'reserved', usd: 0.5 });
    await storySqlite().execute('UPDATE auto_trees SET turns_used = 230 WHERE id = ?', [
      world.treeId,
    ]);
    await useAppStore.getState().loadAutoTrees({ sessionId: world.sessionId });
    const facts = budgetOf(world);
    if (facts === null) {
      throw new Error('the tree has no budget');
    }
    const turns = useAppStore.getState().autoTreeViews[world.sessionId]?.[0]?.tree.turnsUsed ?? 0;

    expect(spentOfLimitTextOf({ facts })).toBe('$98.84 of $100.00');
    expect(
      leadLimitFiguresOf({ facts, turns, requestUsd: 0.13 }).map((figure) => [
        figure.label,
        figure.value,
      ]),
    ).toEqual([
      ['Spent so far', '$98.84 of $100.00'],
      ['Left', '$0.66'],
      ['Reserved for the running turn', '$0.50'],
      ['This request', '$0.13'],
      ['Turns', '230'],
    ]);
    expect(autoBudgetPromptLine({ facts, turnReservedUsd: 0 })).toBe(
      'Budget for this conversation: 100.00 USD. Spent 98.84 USD. Left 0.66 USD.',
    );
  });
});
