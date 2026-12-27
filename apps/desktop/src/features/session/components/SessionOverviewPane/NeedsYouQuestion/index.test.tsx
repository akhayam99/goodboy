// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import {
  deriveDraftAnswer,
  useOpenQuestions,
} from '../../../../context/components/QuestionsTab/useOpenQuestions';
import { dictateInto } from '../../../../voice/testing/dictateInto';
import { NeedsYouQuestion } from '.';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const SCOUT_ID = brandId<AgentId>({ value: 'agent-scout' });
const IMPLEMENTER_ID = brandId<AgentId>({ value: 'agent-implementer' });
const DELEGATE_ID = brandId<AgentId>({ value: 'agent-delegate' });
const AT = brandId<IsoDateTime>({ value: '2026-10-30T09:00:00.000Z' });

type AskParams = Omit<Partial<OpenQuestion>, 'id'> & {
  readonly id: string;
  readonly text: string;
};

const ask = ({ id, text, ...rest }: AskParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: SESSION_ID,
  createdByAgentId: SCOUT_ID,
  text,
  suggestedAnswers: [],
  isBlocking: false,
  userAnswer: null,
  status: 'open',
  createdAt: AT,
  ...rest,
});

const DB_QUESTION = ask({
  id: 'oq-1',
  text: 'Use Postgres or SQLite?',
  suggestedAnswers: ['Postgres', 'SQLite'],
});

const CACHE_QUESTION = ask({
  id: 'oq-2',
  text: 'Redis or Memcached?',
  suggestedAnswers: ['Redis', 'Memcached'],
});

let useAppStore: StoryStore;
let holdAnswer: ReturnType<typeof vi.fn<State['holdAnswer']>>;
let dismissOpenQuestion: ReturnType<typeof vi.fn<State['dismissOpenQuestion']>>;
let restoreDismissedOpenQuestion: ReturnType<typeof vi.fn<State['restoreDismissedOpenQuestion']>>;
let reportError: ReturnType<typeof vi.fn<State['reportError']>>;
let sendQuestionAsMessage: ReturnType<typeof vi.fn<State['sendQuestionAsMessage']>>;
let spawnQuestionDelegates: ReturnType<typeof vi.fn<State['spawnQuestionDelegates']>>;
let navigate: ReturnType<typeof vi.fn<State['navigate']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 0 }, turn_quiet: [] });
  useOpenQuestions.setState({ drafts: {}, staged: [] });
  holdAnswer = vi.fn<State['holdAnswer']>(() => true);
  dismissOpenQuestion = vi.fn<State['dismissOpenQuestion']>(async () => undefined);
  restoreDismissedOpenQuestion = vi.fn<State['restoreDismissedOpenQuestion']>(
    async () => undefined,
  );
  reportError = vi.fn<State['reportError']>(async () => undefined);
  sendQuestionAsMessage = vi.fn<State['sendQuestionAsMessage']>(async () => true);
  spawnQuestionDelegates = vi.fn<State['spawnQuestionDelegates']>(async ({ requests }) =>
    requests.map((request) => ({
      questionId: request.question.id,
      agentId: DELEGATE_ID,
      kind: 'spawned' as const,
    })),
  );
  navigate = vi.fn<State['navigate']>();
  onSent.mockReset();
});

afterEach(cleanup);

type RenderParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly extraAgents?: ReadonlyArray<ReturnType<typeof buildStoryAgent>>;
};

const onSent = vi.fn();

const Tiles = ({ questions }: Pick<RenderParams, 'questions'>) =>
  questions.map((question) => (
    <NeedsYouQuestion
      key={question.id}
      sessionId={SESSION_ID}
      question={question}
      note="Implementer asks, 14m ago"
      isOpen
      isGone={false}
      isActed={false}
      onOpen={() => undefined}
      onSent={onSent}
    />
  ));

const untilArmed = (): Promise<void> =>
  waitFor(() =>
    expect(document.querySelectorAll('[data-question-turn]:not([data-armed])')).toHaveLength(0),
  );

const renderTiles = async ({ questions, extraAgents = [] }: RenderParams) => {
  act(() => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [
          buildStoryAgent({ id: SCOUT_ID, sessionId: SESSION_ID, name: 'scout' }),
          buildStoryAgent({
            id: IMPLEMENTER_ID,
            sessionId: SESSION_ID,
            name: 'implementer',
            status: 'running',
          }),
          ...extraAgents,
        ],
      },
      sessionOpenQuestions: { [SESSION_ID]: [...questions] },
      holdAnswer,
      dismissOpenQuestion,
      restoreDismissedOpenQuestion,
      reportError,
      sendQuestionAsMessage,
      spawnQuestionDelegates,
      navigate,
    });
  });
  render(
    <ToastProvider>
      <Tiles questions={questions} />
    </ToastProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  await untilArmed();
};

const tile = (id: string): HTMLElement => {
  const node = document.querySelector<HTMLElement>(`[data-needs-you-question="${id}"]`);
  if (node === null) {
    throw new Error(`no tile for ${id}`);
  }
  return node;
};

const answerButton = () => screen.getByRole('button', { name: /^Answer/ });

describe('NeedsYouQuestion', () => {
  it('shows every question with its own answer box, the asker left to the page', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });

    screen.getByRole('article', { name: 'Use Postgres or SQLite?' });
    screen.getByRole('article', { name: 'Redis or Memcached?' });
    expect(screen.getAllByRole('textbox', { name: 'Your own answer' })).toHaveLength(2);
    expect(screen.queryByText('scout')).toBeNull();
    expect(screen.queryByText('1 of 2')).toBeNull();
  });

  it('sends a short answer with one press, through the hold that can be undone', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });

    fireEvent.click(within(tile('oq-1')).getByRole('button', { name: 'Postgres' }));

    expect(holdAnswer).toHaveBeenCalledWith({ sessionId: SESSION_ID, question: DB_QUESTION });
    expect(useOpenQuestions.getState().drafts['oq-1']?.selectedSuggestions).toEqual(['Postgres']);
    expect(onSent).toHaveBeenCalledTimes(1);
  });

  it('does not take a press that began before the question was in view', async () => {
    await renderTiles({ questions: [DB_QUESTION] });
    cleanup();
    render(
      <ToastProvider>
        <Tiles questions={[CACHE_QUESTION]} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Redis' }));

    expect(holdAnswer).not.toHaveBeenCalled();
  });

  it('keeps an answer that is on its way as one line, with no second way back', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    act(() => {
      useAppStore.setState({
        heldAnswers: [
          {
            questionId: DB_QUESTION.id,
            sessionId: SESSION_ID,
            askerId: SCOUT_ID,
            questionText: DB_QUESTION.text,
            answer: 'Postgres',
            ownText: '',
            heldAtMs: 1,
            phase: 'held',
          },
        ],
      });
    });

    expect(tile('oq-1').textContent).toContain('Postgres sends in a moment');
    expect(within(tile('oq-1')).queryByRole('button')).toBeNull();
  });

  it('shows an answer the chat holds back, and gives it back', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });
    act(() => {
      useOpenQuestions.getState().toggleSuggestion(DB_QUESTION.id, 'Postgres');
      useOpenQuestions.getState().stageAnswer(DB_QUESTION.id);
    });

    within(tile('oq-1')).getByText('sends with the rest');
    fireEvent.click(within(tile('oq-1')).getByRole('button', { name: 'Undo' }));

    expect(useOpenQuestions.getState().staged).toEqual([]);
    within(tile('oq-1')).getByRole('button', { name: 'Postgres' });
  });

  it('joins the picks and the written answer of a multiple choice', async () => {
    const multi = ask({
      id: 'oq-4',
      text: 'Which events should be retried?',
      suggestedAnswers: ['payment.succeeded', 'refund.created'],
      selectMode: 'many',
    });
    await renderTiles({ questions: [multi] });

    fireEvent.click(screen.getByRole('checkbox', { name: 'payment.succeeded' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Your own answer' }), {
      target: { value: 'payout.paid' },
    });
    fireEvent.click(answerButton());

    expect(holdAnswer).toHaveBeenCalledWith({ sessionId: SESSION_ID, question: multi });
    expect(deriveDraftAnswer(useOpenQuestions.getState().drafts['oq-4'])).toBe(
      'payment.succeeded, payout.paid',
    );
  });

  it('sends an answer dictated and sent at once with its last words, by Enter and by Send', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });
    const first = within(tile('oq-1')).getByRole('textbox', { name: 'Your own answer' });
    const said = dictateInto({ element: first });
    said.hear({ words: 'Postgres' });
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(holdAnswer).not.toHaveBeenCalled();
    said.hear({ words: 'Postgres, but not in tests', isFinal: true });
    expect(holdAnswer).toHaveBeenCalledTimes(1);
    expect(deriveDraftAnswer(useOpenQuestions.getState().drafts['oq-1'])).toBe(
      'Postgres, but not in tests',
    );

    const second = within(tile('oq-2'));
    const again = dictateInto({
      element: second.getByRole('textbox', { name: 'Your own answer' }),
    });
    again.hear({ words: 'Redis' });
    fireEvent.click(second.getByRole('button', { name: 'Send' }));
    expect(holdAnswer).toHaveBeenCalledTimes(1);
    again.hear({ words: 'Redis for now', isFinal: true });
    expect(holdAnswer).toHaveBeenCalledTimes(2);
  });

  it('waits for the last words also from the Answer button of a multiple choice', async () => {
    const multi = ask({
      id: 'oq-6',
      text: 'Which events should be retried?',
      suggestedAnswers: ['payment.succeeded', 'refund.created'],
      selectMode: 'many',
    });
    await renderTiles({ questions: [multi] });
    const said = dictateInto({ element: screen.getByRole('textbox', { name: 'Your own answer' }) });
    said.hear({ words: 'payout' });
    fireEvent.click(answerButton());
    expect(holdAnswer).not.toHaveBeenCalled();
    said.hear({ words: 'payout.paid too', isFinal: true });

    expect(holdAnswer).toHaveBeenCalledTimes(1);
    expect(deriveDraftAnswer(useOpenQuestions.getState().drafts['oq-6'])).toBe('payout.paid too');
  });

  it('sends the picks with Enter from a row, and nothing while nothing is picked', async () => {
    const multi = ask({
      id: 'oq-5',
      text: 'Which events should be retried?',
      suggestedAnswers: ['payment.succeeded', 'refund.created'],
      selectMode: 'many',
    });
    await renderTiles({ questions: [multi] });
    const row = screen.getByRole('checkbox', { name: 'refund.created' });

    fireEvent.keyDown(row, { key: 'Enter' });
    expect(holdAnswer).not.toHaveBeenCalled();
    fireEvent.click(row);
    expect(row.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(row, { key: 'Enter' });

    expect(holdAnswer).toHaveBeenCalledTimes(1);
  });

  it('dismisses a question that does not block', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss question' }));

    expect(dismissOpenQuestion).toHaveBeenCalledWith(SESSION_ID, DB_QUESTION);
  });

  it('offers Undo after a dismiss and brings the question back with it', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss question' }));
    const undo = await screen.findByRole('button', { name: 'Undo' });
    screen.getByText('Question dismissed');
    expect(restoreDismissedOpenQuestion).not.toHaveBeenCalled();
    fireEvent.click(undo);

    expect(restoreDismissedOpenQuestion).toHaveBeenCalledWith(SESSION_ID, DB_QUESTION);
  });

  it('reports an Undo that failed', async () => {
    const failure = new Error('database is locked');
    restoreDismissedOpenQuestion.mockRejectedValueOnce(failure);
    await renderTiles({ questions: [DB_QUESTION] });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss question' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Couldn't restore the question",
          error: failure,
          sessionId: SESSION_ID,
        }),
      ),
    );
  });

  it('offers no Undo when the dismiss failed', async () => {
    dismissOpenQuestion.mockRejectedValueOnce(new Error('database is locked'));
    await renderTiles({ questions: [DB_QUESTION] });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss question' }));

    await waitFor(() => expect(reportError).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('scrolls to the tile a door asked for and focuses its first answer, once', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });
    const second = tile('oq-2');
    const scrollIntoView = vi.fn();
    const anchor = second.querySelector<HTMLElement>('[data-oq-anchor]');
    if (anchor === null) {
      throw new Error('no anchor on the second tile');
    }
    anchor.scrollIntoView = scrollIntoView;

    act(() => {
      useAppStore.getState().requestQuestionFocus({ questionId: CACHE_QUESTION.id });
    });

    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(document.activeElement).toBe(within(second).getByRole('button', { name: 'Redis' }));
    expect(useAppStore.getState().questionFocusTarget).toBeNull();
  });

  it('leaves focus alone when no door asked for the tile', async () => {
    await renderTiles({ questions: [DB_QUESTION, CACHE_QUESTION] });

    expect(document.activeElement).toBe(document.body);
  });

  it('reports a dismiss that failed', async () => {
    const failure = new Error('database is locked');
    dismissOpenQuestion.mockRejectedValueOnce(failure);
    await renderTiles({ questions: [DB_QUESTION] });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss question' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Couldn't dismiss the question",
          error: failure,
          sessionId: SESSION_ID,
        }),
      ),
    );
  });
});

describe('NeedsYouQuestion, a blocking question the agent asked in prose', () => {
  const PROSE_QUESTION = ask({
    id: 'oq-prose',
    text: 'Confermi il push? Dopo apro la PR.',
    isBlocking: true,
  });
  const YES_NO_QUESTION = ask({
    id: 'oq-yes-no',
    text: 'Shall I push the branch now?',
    isBlocking: true,
  });
  const typeReply = (value: string) =>
    fireEvent.change(screen.getByRole('textbox', { name: 'Your own answer' }), {
      target: { value },
    });

  it('cannot be discarded, but its reply can go as a plain message that closes it', async () => {
    await renderTiles({ questions: [PROSE_QUESTION] });

    expect(screen.queryByRole('button', { name: 'Dismiss question' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send as message' })).toBeNull();
    typeReply('Not that one, I left a note on a line of the diff.');
    fireEvent.click(screen.getByRole('button', { name: 'Send as message' }));

    await waitFor(() =>
      expect(sendQuestionAsMessage).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        question: PROSE_QUESTION,
        text: 'Not that one, I left a note on a line of the diff.',
      }),
    );
    expect(holdAnswer).not.toHaveBeenCalled();
    expect(useOpenQuestions.getState().drafts['oq-prose']).toBeUndefined();
  });

  it('keeps what was written when the message did not go through', async () => {
    sendQuestionAsMessage.mockResolvedValueOnce(false);
    await renderTiles({ questions: [PROSE_QUESTION] });

    typeReply('Not that one, I left a note on a line of the diff.');
    fireEvent.click(screen.getByRole('button', { name: 'Send as message' }));

    await waitFor(() => expect(sendQuestionAsMessage).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(useOpenQuestions.getState().drafts['oq-prose']?.customAnswer).toBe(
      'Not that one, I left a note on a line of the diff.',
    );
  });

  it('still answers as an answer from the same field', async () => {
    await renderTiles({ questions: [PROSE_QUESTION] });

    typeReply('Yes, push it.');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(holdAnswer).toHaveBeenCalledWith({ sessionId: SESSION_ID, question: PROSE_QUESTION });
    expect(deriveDraftAnswer(useOpenQuestions.getState().drafts['oq-prose'])).toBe('Yes, push it.');
    expect(sendQuestionAsMessage).not.toHaveBeenCalled();
  });

  it('sends your own words as a plain message next to the ready answers too', async () => {
    await renderTiles({ questions: [YES_NO_QUESTION] });

    typeReply('Wait for the review first.');
    fireEvent.click(screen.getByRole('button', { name: 'Send as message' }));

    await waitFor(() =>
      expect(sendQuestionAsMessage).toHaveBeenCalledWith({
        sessionId: SESSION_ID,
        question: YES_NO_QUESTION,
        text: 'Wait for the review first.',
      }),
    );
  });

  it('offers no plain message on a question that does not block', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    expect(screen.queryByRole('button', { name: 'Send as message' })).toBeNull();
  });
});

describe('NeedsYouQuestion delegation', () => {
  const chooseDelegate = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Let an agent decide' }));

  it('starts no agent before Send to agent', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    chooseDelegate();

    expect(spawnQuestionDelegates).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Send to agent' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('spawns the delegate on Send to agent, carrying the hints the user wrote', async () => {
    await renderTiles({ questions: [DB_QUESTION] });

    chooseDelegate();
    fireEvent.change(screen.getByLabelText('Hints for the delegated agent'), {
      target: { value: 'weigh the migration cost' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send to agent' }));

    expect(spawnQuestionDelegates).toHaveBeenCalledTimes(1);
    const [call] = spawnQuestionDelegates.mock.calls[0] ?? [];
    expect(call?.requests.map((request) => request.question.id)).toEqual(['oq-1']);
    expect(call?.requests[0]?.hints).toBe('weigh the migration cost');
  });

  it('shows a question with a live delegate as waiting on it', async () => {
    await renderTiles({
      questions: [DB_QUESTION, CACHE_QUESTION],
      extraAgents: [
        buildStoryAgent({
          id: DELEGATE_ID,
          sessionId: SESSION_ID,
          name: 'answer: Use Postgres or SQLite?',
          status: 'running',
          ordinal: 5,
          sourceKind: 'open_question',
          sourceThreadId: 'oq-1',
        }),
      ],
    });

    screen.getByTestId('delegate-waiting-row');
    screen.getByRole('button', { name: 'Redis' });
    fireEvent.click(screen.getByTestId('delegate-waiting-row'));

    expect(navigate).toHaveBeenCalledWith({
      to: { at: 'agent', sessionId: SESSION_ID, agentId: DELEGATE_ID },
    });
  });
});
