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
  type IsoDateTime,
  type ProviderRunId,
  type Session,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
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
import { UndoToastBridge } from '../../../app/components/UndoToastBridge';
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

const openCard = (name: string) => screen.findByRole('group', { name }, WAIT);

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
  useOpenQuestions.setState({ staged: [], drafts: {} });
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

const armed = async (name: string): Promise<HTMLElement> => {
  const card = await openCard(name);
  await waitFor(() => expect(card.hasAttribute('data-armed')).toBe(true), WAIT);
  return card;
};

type AskCommandParams = {
  readonly session: Session;
};

const askCommand = ({ session }: AskCommandParams): void => {
  const worker = anAgent({ sessionId: session.id });
  const runId = brandId<ProviderRunId>({ value: 'run-ledger-core' });
  const at = brandId<IsoDateTime>({ value: '2026-11-27T09:00:00.000Z' });
  act(() =>
    store.setState((state) => ({
      sessionPhaseRuns: { ...state.sessionPhaseRuns, [session.id]: [worker] },
      loadAgentTranscript: vi.fn(async () => undefined),
      transcripts: {
        [worker.id]: [
          {
            kind: 'permission_request',
            runId,
            toolUseId: 'tool-1',
            toolName: 'Bash',
            input: { command: 'git push --force origin main' },
            at,
          },
        ],
      },
      agentTurnState: { [worker.id]: { kind: 'blocked', runId, blockedAt: at } },
    })),
  );
};

describe('a press right after an answer', () => {
  it('never allows the command that takes the place of the question', async () => {
    seed();
    const allowAndContinue = vi.fn(async () => undefined);
    store.setState({ answerOpenQuestions: settleAnswer(older), allowAndContinue });
    mount();
    const card = await armed(ROUND);
    askCommand({ session: older });

    fireEvent.click(within(card).getByRole('button', { name: 'Only the total' }), { detail: 1 });
    const allow = await screen.findByRole('button', { name: /^Allow/ }, WAIT);
    fireEvent.click(allow, { detail: 2 });

    expect(allowAndContinue).not.toHaveBeenCalled();
  });

  it('answers nothing on the next card until it stood for a moment and the press began on it', async () => {
    seed();
    store.setState({ answerOpenQuestions: vi.fn(async () => undefined) });
    mount();
    const card = await armed(ROUND);
    fireEvent.click(within(card).getByRole('button', { name: 'Only the total' }));
    const next = await openCard(KEEP);
    const answer = within(next).getByRole('button', { name: 'Each line' });

    fireEvent.click(answer);
    expect(store.getState().heldAnswers.map((entry) => entry.sessionId)).toEqual([older.id]);
    fireEvent.pointerDown(answer);
    await armed(KEEP);
    fireEvent.click(answer);
    expect(store.getState().heldAnswers.map((entry) => entry.sessionId)).toEqual([older.id]);
    fireEvent.pointerDown(answer);
    fireEvent.click(answer);

    expect(store.getState().heldAnswers.map((entry) => entry.sessionId)).toContain(newer.id);
  });

  it('takes the Undo off the screen when the answer is sent', async () => {
    seed();
    const answerOpenQuestions = vi.fn<ReturnType<StoryStore['getState']>['answerOpenQuestions']>(
      async (_session, pairs, _asker, onPersisted) => {
        onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
      },
    );
    store.setState({ answerOpenQuestions });
    render(
      <ToastProvider>
        <UndoToastBridge />
        <HomePage workspaceId={harborline.id} />
      </ToastProvider>,
    );
    const card = await armed(ROUND);
    fireEvent.click(within(card).getByRole('button', { name: 'Only the total' }));
    await screen.findByRole('button', { name: /^Undo/ }, WAIT);

    await sendNow();

    expect(store.getState().heldAnswers).toEqual([]);
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull(), WAIT);
  });

  it('turns the open card into the answer that is not sent, never into a request that is over', async () => {
    seed();
    mount();
    const card = await armed(ROUND);
    const [question] = store.getState().sessionOpenQuestions[older.id] ?? [];
    if (question === undefined) {
      throw new Error('the seed holds no question');
    }

    act(() =>
      store.setState((state) => ({
        sessionOpenQuestions: { ...state.sessionOpenQuestions, [older.id]: [] },
        pendingOpenQuestionDeliveries: {
          [older.id]: {
            attemptId: 'attempt-1',
            pairs: [{ id: question.id, text: question.text, answer: 'Only the total' }],
            askingAgentIds: [null],
            error: 'The agent did not start. What you answered is kept.',
          },
        },
      })),
    );

    await screen.findByRole('button', { name: 'Send again' }, WAIT);
    expect(screen.queryByText('This no longer waits for you.')).toBeNull();
    screen.getByText('Answer not sent');
    expect(sentence()).toBe('Home. Two things wait for you.');
    expect(card.isConnected).toBe(true);
  });

  it('shows an answer that never reached the agent, counts it, and sends it again', async () => {
    seed();
    const retryOpenQuestionDelivery = vi.fn(async () => {
      store.setState({ pendingOpenQuestionDeliveries: {} });
    });
    store.setState({
      retryOpenQuestionDelivery,
      loadSessionAnsweredQuestions: vi.fn(async () => undefined),
      sessionOpenQuestions: {},
      pendingOpenQuestionDeliveries: {
        [older.id]: {
          attemptId: 'attempt-1',
          pairs: [
            {
              id: brandId<OpenQuestionId>({ value: 'question-saved' }),
              text: ROUND,
              answer: 'Only the total',
            },
          ],
          askingAgentIds: [null],
          error: 'The agent did not start. What you answered is kept.',
        },
      },
    });
    mount();

    const card = await armed("Your answer isn't sent yet");
    expect(sentence()).toBe('Home. One thing waits for you.');
    within(card).getByText('Only the total');
    fireEvent.click(await within(card).findByRole('button', { name: 'Send again' }, WAIT));

    expect(retryOpenQuestionDelivery).toHaveBeenCalledWith({
      sessionId: older.id,
      attemptId: 'attempt-1',
    });
    await waitFor(() => expect(sentence()).toBe('Home. Nothing needs you now.'), WAIT);
  });
});
