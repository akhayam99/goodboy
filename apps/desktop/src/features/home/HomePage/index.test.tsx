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
import userEvent from '@testing-library/user-event';
import type { WorkspaceTraceEntry } from '@goodboy/db';
import {
  brandId,
  type ArtifactId,
  type OpenQuestionId,
  type Session,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { sinceOf } from '../model/sinceOf';
import { ToastProvider } from '../../../shared/components/Toast';
import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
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
  ledgerCore,
  openQuestionFor,
  paymentsApi,
  runningState,
  seedColumn,
  sessionOf,
} from '../../workspace/testing/sessionColumn';
import { worktreeStatusOf } from '../../../test/worktreeStatusOf';
import { useOpenQuestions } from '../../context/components/QuestionsTab/useOpenQuestions';
import { HomePage } from './index';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });

type ReportParams = {
  readonly title: string;
};

const reportOf = ({ title }: ReportParams): WorkspaceTraceEntry => ({
  kind: 'report',
  id: `report:${title}`,
  sessionId: brandId<SessionId>({ value: 'session-reports' }),
  goal: '',
  title,
  artifactId: brandId<ArtifactId>({ value: 'report-1' }),
  atMs: Date.now() - 60_000,
});

type MergedParams = {
  readonly number: number;
};

const DAY_MS = 86_400_000;

const daysAgo = (days: number): string => new Date(Date.now() - days * DAY_MS).toISOString();

const mergedOf = ({ number }: MergedParams): WorkspaceTraceEntry => ({
  kind: 'request',
  id: `merged:${number}`,
  sessionId: brandId<SessionId>({ value: 'session-reports' }),
  goal: 'Bump the lockfile',
  title: 'Bump the lockfile',
  step: 'merged',
  number,
  repository: 'harborline/ledger-core',
  isGitlab: false,
  atMs: Date.now() - 60_000,
});

const restOf = (): string => (document.querySelector('[data-home-rest]')?.textContent ?? '').trim();

const WAIT = { timeout: 5_000 };

const ROUND = 'Round each line, or the total?';

const KEEP = 'Keep it for how long?';

const older = sessionOf({ goal: 'Correggere gli arrotondamenti dei pagamenti' });
const newer = sessionOf({ goal: 'Keep the audit log for the accountants' });
const late = sessionOf({ goal: 'Release the holds after the bank confirms' });
const working = sessionOf({ goal: 'Replay the refunds', state: runningState() });

let store: StoryStore;

type AskParams = {
  readonly session: Session;
  readonly text: string;
  readonly createdAt: string;
};

const questionOf = ({ session, text, createdAt }: AskParams) => ({
  ...openQuestionFor({ sessionId: session.id }),
  text,
  createdAt: openQuestionFor({ sessionId: session.id }).createdAt.replace('2026-10-05', createdAt),
  suggestedAnswers: ['Only the total', 'Each line'],
});

const ask = (params: AskParams): void =>
  store.setState((state) => ({
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      [params.session.id]: [
        { ...openQuestionFor({ sessionId: params.session.id }), ...questionOf(params) },
      ],
    },
  }));

const seed = (): void => {
  seedColumn({
    store,
    sessions: [older, newer, late, working],
    mounts: [
      [older, paymentsApi],
      [newer, ledgerCore],
      [late, paymentsApi],
      [working, paymentsApi],
    ],
  });
  ask({ session: older, text: 'Round each line, or the total?', createdAt: '2026-10-01' });
  ask({ session: newer, text: 'Keep it for how long?', createdAt: '2026-10-03' });
};

const mount = () =>
  render(
    <ToastProvider>
      <HomePage workspaceId={harborline.id} />
    </ToastProvider>,
  );

const sentence = (): string => screen.getByRole('heading', { level: 1 }).textContent ?? '';

const openCard = async (name: string): Promise<HTMLElement> => {
  const card = await screen.findByRole('group', { name }, WAIT);
  await waitFor(() => expect(card.hasAttribute('data-armed')).toBe(true), WAIT);
  return card;
};

const nextRequest = (): HTMLElement => screen.getByRole('button', { name: 'Next request' });

const door = (name: string): HTMLElement => screen.getByRole('button', { name });

const waitingRows = (): ReadonlyArray<string> =>
  within(screen.getByRole('list', { name: 'What waits for you' }))
    .getAllByRole('button')
    .map((row) => row.getAttribute('aria-label') ?? '');

const settleAnswer = (session: Session) =>
  vi.fn(async () => {
    store.setState((state) => ({
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [session.id]: [] },
    }));
  });

const answerElsewhere = (session: Session): void =>
  act(() =>
    store.setState((state) => ({
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [session.id]: [] },
    })),
  );

const letCardStand = (): void => {
  const shownAt = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(shownAt + 900);
};

const sendNow = (): Promise<void> => act(() => store.getState().settleHeldAnswers());

const press = (key: string): void => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key });
};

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
  useOpenQuestions.setState({ drafts: {} });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
  });
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('HomePage', () => {
  it('keeps Help on the line of the first sentence, with no row of its own above it', async () => {
    seed();
    mount();

    const help = await screen.findByRole('button', { name: /^Help/ });

    await waitFor(() => expect(help.closest('[data-home-briefing]')).not.toBeNull(), WAIT);
    expect(document.querySelector('[data-page-header]')).toBeNull();
  });

  it('ends Help on the content edge, as the title row of every other page does', async () => {
    seed();
    mount();

    const help = await screen.findByRole('button', { name: /^Help/ });

    await waitFor(() => expect(help.closest('.translate-x-2')).not.toBeNull(), WAIT);
  });

  it('says how many wait and how many work, and stays Home for a screen reader', async () => {
    seed();
    mount();

    await waitFor(() => expect(sentence()).toBe('Home. Two things wait for you.'), WAIT);
    fireEvent.click(await screen.findByRole('button', { name: 'at work' }, WAIT));
    screen.getByRole('button', { name: 'Open Replay the refunds, at work' });
  });

  it('opens the oldest question whole, with every answer and the box in sight', async () => {
    seed();
    mount();

    const card = await openCard(ROUND);
    within(card).getByRole('button', { name: 'Only the total' });
    within(card).getByRole('button', { name: 'Each line' });
    within(card).getByRole('textbox', { name: 'Your own answer' });
    screen.getByRole('button', { name: '1 of 2, show all requests' });
  });

  it('steps with the buttons and the arrow keys, and stops at both ends', async () => {
    seed();
    mount();
    await openCard(ROUND);

    fireEvent.click(nextRequest());
    await openCard(KEEP);
    expect(nextRequest().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(nextRequest());
    await openCard(KEEP);
    press('ArrowLeft');
    await openCard(ROUND);
    press('ArrowRight');
    await openCard(KEEP);
  });

  it('leaves the arrow keys to the box while you write', async () => {
    seed();
    mount();
    const card = await openCard(ROUND);
    const box = within(card).getByRole('textbox', { name: 'Your own answer' });
    box.focus();

    press('ArrowRight');
    press('1');

    await openCard(ROUND);
    expect(document.activeElement).toBe(box);
  });

  it('leaves the box with Esc, keeps the text and gives the card the focus', async () => {
    seed();
    mount();
    const card = await openCard(ROUND);
    const box = within(card).getByRole<HTMLTextAreaElement>('textbox', { name: 'Your own answer' });
    act(() => box.focus());
    fireEvent.change(box, { target: { value: 'Only the' } });

    fireEvent.keyDown(box, { key: 'Escape' });

    await waitFor(() => expect(document.activeElement).toBe(card));
    expect(box.value).toBe('Only the');
  });

  it('opens the list below its two controls, with the open one marked, and Esc closes it', async () => {
    seed();
    mount();
    const card = await openCard(ROUND);

    fireEvent.click(door('wait for you'));

    expect(waitingRows()).toEqual([
      `An agent asks, ${older.goal}, Open`,
      `An agent asks, ${newer.goal}`,
    ]);
    const list = screen.getByRole('list', { name: 'What waits for you' });
    for (const control of [door('wait for you'), nextRequest()]) {
      expect(control.compareDocumentPosition(list)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
    expect(card.isConnected).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: `An agent asks, ${newer.goal}` }));
    await openCard(KEEP);
    expect(waitingRows()[1]).toContain('Open');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'What waits for you' })).toBeNull(),
    );
  });

  it('never moves the open question when a new one arrives, which joins at the end', async () => {
    seed();
    mount();
    const card = await openCard(ROUND);

    act(() => ask({ session: late, text: 'Release all at once?', createdAt: '2026-09-01' }));

    await screen.findByRole('button', { name: '1 of 3, show all requests' }, WAIT);
    expect(card.isConnected).toBe(true);
    fireEvent.click(door('wait for you'));
    expect(waitingRows().map((row) => row.includes(late.goal))).toEqual([false, false, true]);
  });

  it('keeps a half written answer for each request, says Draft in the list, and after leaving', async () => {
    seed();
    const { unmount } = mount();
    const card = await openCard(ROUND);
    fireEvent.change(within(card).getByRole('textbox', { name: 'Your own answer' }), {
      target: { value: 'Only the total, and' },
    });

    fireEvent.click(nextRequest());
    const other = await openCard(KEEP);
    expect(within(other).getByRole<HTMLTextAreaElement>('textbox').value).toBe('');
    fireEvent.click(door('wait for you'));
    expect(waitingRows()[0]).toBe(`An agent asks, ${older.goal}, Draft`);
    unmount();
    mount();

    const again = await openCard(ROUND);
    expect(within(again).getByRole<HTMLTextAreaElement>('textbox').value).toBe(
      'Only the total, and',
    );
    within(again).getByRole('button', { name: 'Each line' });
  });

  it('answers with a press, then opens the next one and gives it the focus', async () => {
    seed();
    const answerOpenQuestions = settleAnswer(older);
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard(ROUND);

    fireEvent.click(within(card).getByRole('button', { name: 'Only the total' }));

    const next = await openCard(KEEP);
    expect(sentence()).toBe('Home. One thing waits for you.');
    expect(answerOpenQuestions).not.toHaveBeenCalled();
    await sendNow();
    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
    expect(answerOpenQuestions).toHaveBeenCalledWith(
      older.id,
      [expect.objectContaining({ answer: 'Only the total' })],
      null,
      expect.anything(),
    );
    await waitFor(() => expect(document.activeElement).toBe(next), WAIT);
    await waitFor(() => expect(sentence()).toBe('Home. One thing waits for you.'), WAIT);
    expect(screen.queryByRole('button', { name: 'Next request' })).toBeNull();
  });

  it('sends nothing on the second press of a double click, which lands on the next card', async () => {
    seed();
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard(ROUND);

    fireEvent.click(within(card).getByRole('button', { name: 'Only the total' }), { detail: 1 });
    const next = await openCard(KEEP);
    fireEvent.click(within(next).getByRole('button', { name: 'Only the total' }), { detail: 2 });

    await openCard(KEEP);
    await sendNow();
    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
  });

  it('answers with a number once the card was in view, and not before', async () => {
    seed();
    const answerOpenQuestions = settleAnswer(older);
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard(ROUND);
    await waitFor(() => expect(document.activeElement).toBe(card), WAIT);

    press('2');
    expect(store.getState().heldAnswers).toEqual([]);
    letCardStand();
    press('2');

    await openCard(KEEP);
    await sendNow();
    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
  });

  it('sends two ticked answers and your own words together', async () => {
    seed();
    const answerOpenQuestions = settleAnswer(older);
    store.setState((state) => ({
      answerOpenQuestions,
      sessionOpenQuestions: {
        ...state.sessionOpenQuestions,
        [older.id]: (state.sessionOpenQuestions[older.id] ?? []).map((question) => ({
          ...question,
          selectMode: 'many' as const,
        })),
      },
    }));
    mount();
    const card = await openCard(ROUND);
    const send = within(card).getByRole<HTMLButtonElement>('button', { name: 'Answer' });
    expect(send.disabled).toBe(true);

    fireEvent.click(within(card).getByRole('checkbox', { name: 'Only the total' }));
    fireEvent.click(within(card).getByRole('checkbox', { name: 'Each line' }));
    fireEvent.change(within(card).getByRole('textbox', { name: 'Your own answer' }), {
      target: { value: 'and say why' },
    });
    expect(answerOpenQuestions).not.toHaveBeenCalled();
    fireEvent.click(send);
    await sendNow();

    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
    expect(answerOpenQuestions).toHaveBeenCalledWith(
      older.id,
      [expect.objectContaining({ answer: 'Only the total, Each line, and say why' })],
      null,
      expect.anything(),
    );
  });

  it('sends your own words with Enter, without an answer picked before', async () => {
    seed();
    const answerOpenQuestions = settleAnswer(older);
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard(ROUND);
    const [question] = store.getState().sessionOpenQuestions[older.id] ?? [];
    if (question === undefined) {
      throw new Error('the seed holds no question');
    }
    act(() => useOpenQuestions.getState().toggleSuggestion(question.id, 'Each line'));
    const box = within(card).getByRole('textbox', { name: 'Your own answer' });
    fireEvent.change(box, { target: { value: 'Neither, ask Northwind' } });

    fireEvent.keyDown(box, { key: 'Enter' });
    await sendNow();

    expect(answerOpenQuestions).toHaveBeenCalledTimes(1);
    expect(answerOpenQuestions).toHaveBeenCalledWith(
      older.id,
      [expect.objectContaining({ answer: 'Neither, ask Northwind' })],
      null,
      expect.anything(),
    );
  });

  it('keeps the card and says so when the question no longer waits, and moves on when you say', async () => {
    seed();
    mount();
    const card = await openCard(ROUND);

    answerElsewhere(older);

    await within(card).findByText('This no longer waits for you.', undefined, WAIT);
    within(card).getByText(ROUND);
    expect(within(card).queryByRole('button', { name: 'Only the total' })).toBeNull();
    expect(sentence()).toBe('Home. One thing waits for you.');
    await waitFor(() => expect(card.hasAttribute('data-armed')).toBe(true), WAIT);
    fireEvent.click(within(card).getByRole('button', { name: 'Next one' }));
    await openCard(KEEP);
  });

  it('keeps the room of the open list when a request arrives, so the card stays put', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(72);
    seed();
    mount();
    await openCard(ROUND);
    fireEvent.click(door('wait for you'));
    const list = document.querySelector<HTMLElement>('[data-home-list="waiting"]');
    expect(list?.style.height).toBe('72px');

    act(() => ask({ session: late, text: 'Release them all?', createdAt: '2026-10-04' }));

    expect(waitingRows()).toHaveLength(3);
    expect(list?.style.height).toBe('72px');
  });

  it('brings a request back in its place, in words and with the text, when the send fails', async () => {
    seed();
    store.setState({
      answerOpenQuestions: vi.fn(async () => {
        throw new Error('the database is locked');
      }),
    });
    mount();
    const card = await openCard(ROUND);
    const box = within(card).getByRole('textbox', { name: 'Your own answer' });
    fireEvent.change(box, { target: { value: 'Neither, ask Northwind' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await openCard(KEEP);

    await sendNow();

    await openCard(KEEP);
    expect(sentence()).toBe('Home. Two things wait for you.');
    fireEvent.click(door('wait for you'));
    expect(waitingRows()[0]).toBe(`An agent asks, ${older.goal}, Not sent`);
    fireEvent.click(screen.getByRole('button', { name: 'Previous request' }));
    const again = await openCard(ROUND);
    expect(within(again).getByRole('alert').textContent).toBe(
      "Your answer didn't go out: the database is locked",
    );
    expect(within(again).getByRole<HTMLTextAreaElement>('textbox').value).toBe(
      'Neither, ask Northwind',
    );
  });

  it('undoes an answer: nothing is sent, the request opens again with your text', async () => {
    seed();
    const answerOpenQuestions = vi.fn(async () => undefined);
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard(ROUND);
    const box = within(card).getByRole('textbox', { name: 'Your own answer' });
    fireEvent.change(box, { target: { value: 'Neither, ask Northwind' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await openCard(KEEP);
    expect(store.getState().undoNotices.at(-1)?.toast.message).toBe(
      'Answered: Neither, ask Northwind',
    );

    await act(async () => {
      await store.getState().undoLastOperation({});
    });

    const again = await openCard(ROUND);
    expect(within(again).getByRole<HTMLTextAreaElement>('textbox').value).toBe(
      'Neither, ask Northwind',
    );
    expect(sentence()).toBe('Home. Two things wait for you.');
    screen.getByRole('button', { name: '1 of 2, show all requests' });
    await sendNow();
    expect(answerOpenQuestions).not.toHaveBeenCalled();
  });

  it('sends a held answer when you leave Home', async () => {
    seed();
    const answerOpenQuestions = settleAnswer(older);
    store.setState({ answerOpenQuestions });
    const { unmount } = mount();
    const card = await openCard(ROUND);
    fireEvent.click(within(card).getByRole('button', { name: 'Each line' }));

    unmount();

    await waitFor(() => expect(answerOpenQuestions).toHaveBeenCalledTimes(1), WAIT);
  });

  it('goes back to a question of the same session with Undo', async () => {
    seed();
    const [first] = store.getState().sessionOpenQuestions[older.id] ?? [];
    if (first === undefined) {
      throw new Error('the seed holds no question');
    }
    const second = {
      ...first,
      id: brandId<OpenQuestionId>({ value: 'question-second' }),
      text: 'And from which month?',
    };
    store.setState((state) => ({
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [older.id]: [first, second] },
    }));
    mount();
    const card = await openCard(ROUND);

    fireEvent.click(within(card).getByRole('button', { name: 'Each line' }));
    await screen.findByText('And from which month?', undefined, WAIT);
    expect(sentence()).toBe('Home. Two things wait for you.');
    await act(async () => {
      await store.getState().undoLastOperation({});
    });

    await screen.findByText(ROUND, undefined, WAIT);
    expect(screen.queryByText('And from which month?')).toBeNull();
    expect(screen.queryByText(/You picked/)).toBeNull();
  });

  it('walks from the sentence to the pager, the card and the box', async () => {
    seed();
    mount();
    await openCard(ROUND);
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    door('wait for you').focus();

    const seen: Array<string> = [];
    for (let index = 0; index < 8; index += 1) {
      await user.tab();
      const active = document.activeElement;
      seen.push(active?.getAttribute('aria-label') ?? active?.textContent ?? '');
    }

    expect(seen).toEqual([
      'Previous request',
      '1 of 2, show all requests',
      'Next request',
      'Help',
      `Open ${older.goal}, where it waits`,
      'Only the total',
      'Each line',
      'Your own answer',
    ]);
  });

  it('offers the start box when nothing waits', async () => {
    seedColumn({ store, sessions: [older], mounts: [[older, paymentsApi]] });
    mount();

    await waitFor(() => expect(sentence()).toBe('Home. Nothing needs you now.'), WAIT);
    within(screen.getByRole('region', { name: 'Start the next thing' })).getByRole('textbox');
    expect(screen.queryByRole('button', { name: 'Next request' })).toBeNull();
  });

  it('asks one question on the first day', async () => {
    seedColumn({ store, sessions: [] });
    mount();

    await waitFor(
      () => expect(sentence()).toBe('Home. Nothing runs yet. What should get done first?'),
      WAIT,
    );
  });

  it('claims nothing while the workspace loads', () => {
    store.setState({ boardReady: false });
    mount();

    screen.getByRole('status', { name: 'Reading what waits for you' });
    expect(screen.queryByText(/Nothing needs/)).toBeNull();
  });

  it('shortens the second sentence when it would pass four lines', async () => {
    const heightOf = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        return Math.ceil((this.textContent ?? '').length / 14) * 32;
      });
    seed();
    storySpies.listWorkspaceTrace.mockResolvedValue([mergedOf({ number: 7 })]);
    mount();

    const since = sinceOf({ now: Date.now(), lastDayMs: null }).words;
    await waitFor(
      () => expect(restOf()).toBe(`One session is at work. One was merged ${since}.`),
      WAIT,
    );
    heightOf.mockRestore();
  });

  it('says since which day when you come back after a week', async () => {
    seedColumn({
      store,
      sessions: [sessionOf({ goal: older.goal, lastOpenedAt: daysAgo(9) })],
    });
    storySpies.listWorkspaceTrace.mockResolvedValue([mergedOf({ number: 7 })]);
    mount();

    await waitFor(
      () =>
        expect(restOf()).toBe(
          `One pull request was merged since ${formatDayMonth({ at: daysAgo(9) })}.`,
        ),
      WAIT,
    );
    const [read] = storySpies.listWorkspaceTrace.mock.calls.at(-1) ?? [];
    expect(read?.sinceMs).toBeLessThan(Date.now() - 8 * DAY_MS);
  });

  it('says nothing of what waits while a session has no place yet, then counts it', async () => {
    seedColumn({ store, sessions: [older], mounts: [[older, paymentsApi]] });
    store.setState({ unplacedSessions: new Map([[older.id, 'building' as const]]) });
    mount();

    screen.getByRole('status', { name: 'Reading what waits for you' });
    expect(screen.queryByText(/Nothing needs/)).toBeNull();
    act(() => {
      ask({ session: older, text: ROUND, createdAt: '2026-10-01' });
      store.setState({ unplacedSessions: new Map() });
    });

    await openCard(ROUND);
    expect(sentence()).toBe('Home. One thing waits for you.');
  });

  it('says what could not be read with a Retry, and shows it once it can', async () => {
    seed();
    storySpies.listWorkspaceTrace.mockRejectedValueOnce(new Error('the database is locked'));
    storySpies.listWorkspaceTrace.mockResolvedValue([
      reportOf({ title: 'Why webhooks were slow' }),
    ]);
    mount();

    await screen.findByText("What happened can't be read.", undefined, WAIT);
    fireEvent.click(screen.getByRole('button', { name: /^Retry/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'done' }, WAIT));
    screen.getByRole('button', { name: 'Open the report Why webhooks were slow' });
    expect(screen.queryByText("What happened can't be read.")).toBeNull();
  });

  it('drops the late answer of the workspace you left', async () => {
    seed();
    let answerLate = (_: ReadonlyArray<WorkspaceTraceEntry>): void => undefined;
    const lateAnswer = new Promise<ReadonlyArray<WorkspaceTraceEntry>>((resolve) => {
      answerLate = resolve;
    });
    storySpies.listWorkspaceTrace.mockImplementation(({ workspaceId }) =>
      workspaceId === harborline.id
        ? lateAnswer
        : Promise.resolve([reportOf({ title: 'Report of Northwind' })]),
    );
    const { rerender } = mount();
    rerender(
      <ToastProvider>
        <HomePage workspaceId={NORTHWIND} />
      </ToastProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'done' }, WAIT));
    screen.getByRole('button', { name: 'Open the report Report of Northwind' });

    await act(async () => answerLate([reportOf({ title: 'Report of Harborline' })]));

    expect(screen.queryByText(/Report of Harborline/)).toBeNull();
  });
});
