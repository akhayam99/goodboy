// @vitest-environment happy-dom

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

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { STANDING_SLOT } from '@goodboy/core/context';
import type { WorkspaceTraceEntry } from '@goodboy/db';
import { brandId, type ContextSlot, type IsoDateTime, type Session } from '@goodboy/types';
import { ToastProvider } from '../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import {
  harborline,
  mountGithubOf,
  mountOf,
  openQuestionFor,
  paymentsApi,
  runningState,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { HomePage } from './index';

const WAIT = { timeout: 5_000 };

const TITLE = 'Pick up where you left off';

const ITALIAN_LINE =
  "L'arrotondamento è corretto in ledger-core e i totali tornano al centesimo. Resta da capire perché l'esportazione mensile di Northwind somma due volte le commissioni dei bonifici respinti a fine mese, sì.";

const LONG_TITLE =
  'Warn every merchant of Northwind and Cascadia before a payout hold starts, by email and in the console';

type AgoParams = {
  readonly minutes: number;
};

const minutesAgo = ({ minutes }: AgoParams): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

type LeftParams = AgoParams & {
  readonly goal: string;
};

const leftOf = ({ goal, minutes }: LeftParams): Session =>
  sessionOf({ goal, updatedAt: minutesAgo({ minutes }) });

type SlotParams = {
  readonly value: string;
};

const standingSlot = ({ value }: SlotParams): ContextSlot => ({
  key: STANDING_SLOT,
  value: JSON.stringify({ text: value, at: '2026-12-26T09:00:00.000Z' }),
  enabled: true,
});

let store: StoryStore;

const mount = () =>
  render(
    <ToastProvider>
      <HomePage workspaceId={harborline.id} />
    </ToastProvider>,
  );

const rows = async (): Promise<ReadonlyArray<HTMLElement>> =>
  within(await screen.findByRole('list', { name: TITLE }, WAIT)).getAllByRole('listitem');

const titlesOf = (list: ReadonlyArray<HTMLElement>): ReadonlyArray<string> =>
  list.map(
    (row) => within(row).getAllByRole('button')[0]?.getAttribute('aria-label')?.split(',')[0] ?? '',
  );

const sixLeft = (): ReadonlyArray<Session> =>
  [50, 10, 40, 20, 60, 30].map((minutes) => leftOf({ goal: `Goal of ${minutes}`, minutes }));

const ask = (session: Session): void =>
  store.setState((state) => ({
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [session.id]: [openQuestionFor({ sessionId: session.id })],
    },
  }));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  installFakeResizeObserver();
  await resetStoryStore();
  stubStoryInvoke({
    worktree_status: () => worktreeStatusOf({}),
    gh_run: () => ({ stdout: 'harborline/ledger-core', stderr: '', exitCode: 0 }),
  });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('Pick up where you left off', () => {
  it('lists the last five, newest first, and sends the rest to the Board', async () => {
    seedColumn({ store, sessions: sixLeft() });
    mount();

    expect(titlesOf(await rows())).toEqual([
      'Open Goal of 10',
      'Open Goal of 20',
      'Open Goal of 30',
      'Open Goal of 40',
      'Open Goal of 50',
    ]);
    screen.getByRole('button', { name: 'All sessions' });
  });

  it('offers no way to the rest when five is all there is', async () => {
    seedColumn({ store, sessions: sixLeft().slice(0, 5) });
    mount();

    expect(await rows()).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'All sessions' })).toBeNull();
  });

  it('shows one session with its state, its age and the line of its Overview', async () => {
    const session = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    storySpies.listSlotsOfSessions.mockResolvedValue(
      new Map([[session.id, [standingSlot({ value: 'The old one is valid to Friday.' })]]]),
    );
    seedColumn({ store, sessions: [session] });
    mount();

    await screen.findByText('The old one is valid to Friday.', undefined, WAIT);
    const [row] = await rows();
    expect(row?.textContent).toContain('12m ago');
    expect(row?.textContent).not.toContain('Open');
    expect(row?.querySelector('svg')).toBeNull();
  });

  it('draws no section and no title without a session', async () => {
    seedColumn({
      store,
      sessions: [],
      archived: [leftOf({ goal: 'Put away', minutes: 5 })],
    });
    mount();

    await screen.findByRole('region', { name: 'Start the next thing' }, WAIT);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('keeps a long title and a long Italian line whole in the row', async () => {
    const session = leftOf({ goal: LONG_TITLE, minutes: 3 });
    expect(ITALIAN_LINE.length).toBeGreaterThanOrEqual(200);
    storySpies.listSlotsOfSessions.mockResolvedValue(
      new Map([[session.id, [standingSlot({ value: ITALIAN_LINE })]]]),
    );
    seedColumn({ store, sessions: [session] });
    mount();

    await screen.findByText(ITALIAN_LINE, undefined, WAIT);
    expect(screen.getByText(LONG_TITLE, { selector: '[data-home-pick-up] *' }).textContent).toBe(
      LONG_TITLE,
    );
  });

  it('says the last thing that happened when no line was ever written', async () => {
    const session = leftOf({ goal: 'Bump the lockfile', minutes: 3 });
    const opened: WorkspaceTraceEntry = {
      kind: 'request',
      id: 'opened:7',
      sessionId: session.id,
      goal: session.goal,
      title: 'Bump the lockfile of ledger-core',
      step: 'opened',
      number: 7,
      repository: 'harborline/ledger-core',
      isGitlab: false,
      atMs: Date.now() - 60_000,
    };
    storySpies.listWorkspaceTrace.mockResolvedValue([opened]);
    seedColumn({ store, sessions: [session] });
    mount();

    await screen.findByText('Opened #7 Bump the lockfile of ledger-core', undefined, WAIT);
  });

  it('reads the lines of five sessions once, and loads no session for a row', async () => {
    const sessions = sixLeft();
    seedColumn({ store, sessions });
    const loadSessionSlots = vi.spyOn(store.getState(), 'loadSessionSlots');
    mount();
    await rows();

    await waitFor(() => expect(storySpies.listSlotsOfSessions).toHaveBeenCalledTimes(1), WAIT);
    expect(storySpies.listSlotsOfSessions.mock.calls[0]?.[0].sessionIds).toHaveLength(5);
    expect(loadSessionSlots).not.toHaveBeenCalled();
  });

  it('says the lines could not be read, and shows them after Retry', async () => {
    const session = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    storySpies.listSlotsOfSessions.mockRejectedValueOnce(new Error('the database is locked'));
    storySpies.listSlotsOfSessions.mockResolvedValue(
      new Map([[session.id, [standingSlot({ value: 'Both secrets work.' })]]]),
    );
    seedColumn({ store, sessions: [session] });
    mount();

    await screen.findByText("Where the sessions stand can't be read.", undefined, WAIT);
    fireEvent.click(screen.getByRole('button', { name: /^Retry/ }));

    await screen.findByText('Both secrets work.', undefined, WAIT);
    expect(screen.queryByText("Where the sessions stand can't be read.")).toBeNull();
  });

  it('names the pull request and its state, on screen and for a screen reader', async () => {
    const session = leftOf({ goal: 'Replay the refunds', minutes: 5 });
    const mount318 = mountOf({ session, project: paymentsApi });
    seedColumn({ store, sessions: [session], mounts: [[session, paymentsApi]] });
    store.setState({
      mountGithub: { [mount318.mountId]: mountGithubOf({ mount: mount318, number: 318 }) },
    });
    mount();

    await screen.findByRole(
      'button',
      { name: 'Open Replay the refunds, pull request 318 open, In review' },
      WAIT,
    );
    const [row] = await rows();
    expect(row?.querySelector('[data-request-state="open"]')?.textContent).toBe('#318');
    expect(row?.querySelectorAll('svg')).toHaveLength(1);
  });

  it('shows words, not markdown, in the line of a row', async () => {
    const session = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    storySpies.listSlotsOfSessions.mockResolvedValue(
      new Map([[session.id, [standingSlot({ value: '**Fixed** in `ledger-core`.' })]]]),
    );
    seedColumn({ store, sessions: [session] });
    mount();

    await screen.findByText('Fixed in ledger-core.', undefined, WAIT);
  });

  it('leaves out the session whose request is still open above', async () => {
    const asked = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    const other = leftOf({ goal: 'Replay the refunds', minutes: 20 });
    seedColumn({ store, sessions: [asked, other], questions: [asked] });
    mount();
    await screen.findByRole('group', { name: 'Which retry window should the webhook use?' }, WAIT);

    act(() => store.setState({ sessionOpenQuestions: {} }));

    await screen.findByText('This no longer waits for you.', undefined, WAIT);
    expect(titlesOf(await rows())).toEqual(['Open Replay the refunds']);
  });

  it('says so when the line of a new session could not be read after a good first read', async () => {
    const known = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    const fresh = leftOf({ goal: 'Replay the refunds', minutes: 1 });
    storySpies.listSlotsOfSessions.mockResolvedValueOnce(
      new Map([[known.id, [standingSlot({ value: 'Both secrets work.' })]]]),
    );
    storySpies.listSlotsOfSessions.mockRejectedValueOnce(new Error('the database is locked'));
    seedColumn({ store, sessions: [known] });
    mount();
    await screen.findByText('Both secrets work.', undefined, WAIT);

    act(() => store.setState({ sessions: [known, fresh] }));

    await screen.findByText("Where the sessions stand can't be read.", undefined, WAIT);
    screen.getByText('Both secrets work.');
    expect(document.querySelector('[data-pick-up-line="reading"]')).toBeNull();
  });

  it('keeps the line it has and says so when it could not be read again', async () => {
    const known = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    storySpies.listSlotsOfSessions.mockResolvedValueOnce(
      new Map([[known.id, [standingSlot({ value: 'Both secrets work.' })]]]),
    );
    storySpies.listSlotsOfSessions.mockRejectedValueOnce(new Error('the database is locked'));
    seedColumn({ store, sessions: [known] });
    mount();
    await screen.findByText('Both secrets work.', undefined, WAIT);

    act(() =>
      store.setState({
        summarizerStatus: {
          [known.id]: {
            status: 'idle',
            lastUpdate: brandId<IsoDateTime>({ value: '2026-12-27T10:00:00.000Z' }),
            error: null,
            lastAttempt: null,
          },
        },
      }),
    );

    await screen.findByText("Where the sessions stand can't be read.", undefined, WAIT);
    screen.getByText('Both secrets work.');
  });

  it('asks for five lines in a workspace of 300 sessions', async () => {
    seedColumn({
      store,
      sessions: Array.from({ length: 300 }, (_, index) =>
        leftOf({ goal: `Goal ${index}`, minutes: index + 1 }),
      ),
    });
    mount();
    expect(await rows()).toHaveLength(5);

    await waitFor(() => expect(storySpies.listSlotsOfSessions).toHaveBeenCalledTimes(1), WAIT);
    expect(storySpies.listSlotsOfSessions.mock.calls[0]?.[0].sessionIds).toHaveLength(5);
  });

  it('opens the session with one press', async () => {
    const session = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    seedColumn({ store, sessions: [session] });
    mount();
    const [row] = await rows();

    fireEvent.click(within(row ?? document.body).getByRole('button', { name: /^Open Rotate/ }));

    await waitFor(() => expect(store.getState().currentSessionId).toBe(session.id), WAIT);
  });

  it('moves a session up into the request when it starts to wait', async () => {
    const first = leftOf({ goal: 'Rotate the signing secret', minutes: 12 });
    const second = leftOf({ goal: 'Replay the refunds', minutes: 20 });
    seedColumn({ store, sessions: [first, second] });
    mount();
    expect(await rows()).toHaveLength(2);

    act(() => ask(first));

    const card = await screen.findByRole(
      'group',
      { name: 'Which retry window should the webhook use?' },
      WAIT,
    );
    const left = await rows();
    expect(titlesOf(left)).toEqual(['Open Replay the refunds']);
    expect(card.compareDocumentPosition(left[0] ?? card)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('region', { name: 'Start the next thing' })).toBeNull();
  });

  it('says Running with the words of the Board for a session at work', async () => {
    const session = sessionOf({
      goal: 'Replay the refunds',
      updatedAt: minutesAgo({ minutes: 2 }),
      state: runningState(),
    });
    seedColumn({ store, sessions: [session] });
    mount();

    const [row] = await rows();
    within(row ?? document.body).getByRole('button', { name: 'Open Replay the refunds, Running' });
  });
});
