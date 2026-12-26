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
  type Session,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { ToastProvider } from '../../../shared/components/Toast';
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

const WAIT = { timeout: 5_000 };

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

const openCard = (name: string) => screen.findByRole('group', { name }, WAIT);

const queue = (): ReadonlyArray<string> =>
  within(screen.getByRole('list', { name: 'Next in line' }))
    .getAllByRole('button')
    .map((row) => row.getAttribute('aria-label') ?? '');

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
  useOpenQuestions.setState({ staged: [], drafts: {} });
  store.setState({
    currentWorkspaceId: harborline.id,
    boardReady: true,
    switchingToWorkspaceId: null,
  });
});

afterEach(cleanup);

describe('HomePage', () => {
  it('says how many wait and how many work, and stays Home for a screen reader', async () => {
    seed();
    mount();

    await waitFor(
      () => expect(sentence()).toBe('Home. Two things wait for you, one session is at work.'),
      WAIT,
    );
    within(screen.getByRole('region', { name: 'At work' })).getByRole('button', {
      name: 'Open Replay the refunds, at work',
    });
  });

  it('opens the oldest question whole, with the next one behind it', async () => {
    seed();
    mount();

    const card = await openCard('Round each line, or the total?');
    within(card).getByText('Only the total');
    expect(queue()).toEqual([`Show Keep it for how long?, ${newer.goal}`]);
  });

  it('never moves the open question when a new one arrives, and opens the one you pull', async () => {
    seed();
    mount();
    await openCard('Round each line, or the total?');

    act(() => ask({ session: late, text: 'Release all at once?', createdAt: '2026-09-01' }));

    await openCard('Round each line, or the total?');
    expect(queue()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /^Show Release all at once\?/ }));
    await openCard('Release all at once?');
    expect(queue()[0]).toContain('Round each line, or the total?');
  });

  it('answers in place with the keys, then opens the next one and gives it the focus', async () => {
    seed();
    const answerOpenQuestions = vi.fn(async () => {
      store.setState((state) => ({
        sessionOpenQuestions: { ...state.sessionOpenQuestions, [older.id]: [] },
      }));
    });
    store.setState({ answerOpenQuestions });
    mount();
    const card = await openCard('Round each line, or the total?');
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    fireEvent.keyDown(document.activeElement ?? document.body, { key: '1' });
    await user.click(within(card).getByRole('button', { name: /^Answer/ }));

    await waitFor(() => expect(answerOpenQuestions).toHaveBeenCalledTimes(1), WAIT);
    const next = await openCard('Keep it for how long?');
    await waitFor(() => expect(document.activeElement?.contains(next)).toBe(true), WAIT);
    expect(document.activeElement).not.toBe(document.body);
    await waitFor(() => expect(sentence()).toContain('One thing waits for you'), WAIT);
  });

  it('keeps the question open when the answer could not be saved', async () => {
    seed();
    store.setState({
      answerOpenQuestions: vi.fn(async () => {
        throw new Error('the database is locked');
      }),
    });
    mount();
    const card = await openCard('Round each line, or the total?');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: '1' });
    fireEvent.click(within(card).getByRole('button', { name: /^Answer/ }));

    await waitFor(
      () => expect(store.getState().answerOpenQuestions).toHaveBeenCalledTimes(1),
      WAIT,
    );
    await openCard('Round each line, or the total?');
  });

  it('offers the start line when nothing waits', async () => {
    seedColumn({ store, sessions: [older], mounts: [[older, paymentsApi]] });
    mount();

    await waitFor(() => expect(sentence()).toBe('Home. Nothing needs you now.'), WAIT);
    const block = screen.getByRole('region', { name: 'Start the next thing' });
    within(block).getByRole('button', { name: 'Ask about the code in Chat' });
    within(block).getByRole('button', { name: 'Start' });
  });

  it('asks one question on the first day', async () => {
    seedColumn({ store, sessions: [] });
    mount();

    await waitFor(() => expect(sentence()).toBe('Home. What should get done first?'), WAIT);
    expect(screen.queryByRole('region', { name: 'At work' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Later today' })).toBeNull();
  });

  it('claims nothing while the workspace loads', () => {
    store.setState({ boardReady: false });
    mount();

    screen.getByRole('status', { name: 'Reading what waits for you' });
    expect(screen.queryByText(/Nothing needs/)).toBeNull();
  });

  it('says what could not be read with a Retry, and shows it once it can', async () => {
    seed();
    storySpies.listWorkspaceTrace.mockRejectedValueOnce(new Error('the database is locked'));
    storySpies.listWorkspaceTrace.mockResolvedValue([
      reportOf({ title: 'Why webhooks were slow' }),
    ]);
    mount();

    await screen.findByText("What happened can't be read.", undefined, WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('button', { name: 'Open the report Why webhooks were slow' }, WAIT);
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
    await screen.findByRole('button', { name: 'Open the report Report of Northwind' }, WAIT);

    await act(async () => answerLate([reportOf({ title: 'Report of Harborline' })]));

    expect(screen.queryByText(/Report of Harborline/)).toBeNull();
  });
});
