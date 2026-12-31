// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);

vi.mock('../../../../shared/platform/isOffered', () => ({ isOffered: () => true }));

const { markOpenQuestionAnswered, getOpenQuestionById } = vi.hoisted(() => ({
  getOpenQuestionById: vi.fn(async (): Promise<unknown> => null),
  markOpenQuestionAnswered: vi.fn(async () => true),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../storyHarness')).dbModuleMock({
    markOpenQuestionAnswered,
    getOpenQuestionById,
  }),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';
import { answerDraft } from '../../../../features/context/answerDraft';
import { openQuestionFor } from '../../../../features/workspace/testing/sessionColumn';
import { stageInfoOf } from '../../session-view/stageInfoOf';
import { OpenQuestionDeliveryError } from '../openQuestionDeliveryError';
import { QuestionNotAskedError } from '../questionNotAskedError';
import { HOLD_MS } from './holdTimers';
import { writtenAnswers } from './writtenAnswers';

const session = aSession();
const first: OpenQuestion = openQuestionFor({ sessionId: session.id });
const second: OpenQuestion = {
  ...first,
  id: brandId<OpenQuestionId>({ value: 'question-second' }),
  text: 'And from which month?',
};

let store: StoryStore;

type AnswerParams = {
  readonly question: OpenQuestion;
  readonly text: string;
};

type AnswerCall = Parameters<ReturnType<StoryStore['getState']>['answerOpenQuestions']>;

const answerOpenQuestions = vi.fn(async (...[, pairs, , onPersisted]: AnswerCall) => {
  onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
});

const answer = ({ question, text }: AnswerParams): boolean => {
  answerDraft.write({ questionId: question.id, text });
  return store.getState().holdAnswer({ sessionId: session.id, question });
};

const draftOf = (): string => answerDraft.of({ questionId: first.id }).ownText;

const closesOfSave = () =>
  storySpies.tauriInvoke.mock.calls.filter(([command]) => command === 'browser_saves_close');

const reasonOf = (): string | null => stageInfoOf(store.getState(), session).attention;

const sentTexts = (): ReadonlyArray<string> =>
  answerOpenQuestions.mock.calls.flatMap(([, pairs]) => pairs.map((pair) => pair.answer));

const notices = (): ReadonlyArray<string | undefined> =>
  store.getState().undoNotices.map(({ toast }) => toast.title ?? toast.message);

const undo = (): Promise<boolean> => store.getState().undoLastOperation({});

const passHold = (): Promise<unknown> => vi.advanceTimersByTimeAsync(HOLD_MS);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ browser_saves_close: null });
  localStorage.clear();
  answerOpenQuestions.mockClear();
  answerDraft.drop({ questionId: first.id });
  answerDraft.drop({ questionId: second.id });
  vi.useFakeTimers();
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [] },
    sessionOpenQuestions: { [session.id]: [first] },
    answerOpenQuestions,
  });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('a held answer', () => {
  it('waits five seconds, leaves the numbers at once and is sent one time', async () => {
    expect(reasonOf()).toBe('open-question');

    expect(answer({ question: first, text: 'Only the total' })).toBe(true);
    expect(answer({ question: first, text: 'Only the total' })).toBe(false);

    expect(reasonOf()).toBeNull();
    await vi.advanceTimersByTimeAsync(HOLD_MS - 1);
    expect(sentTexts()).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sentTexts()).toEqual(['Only the total']);
    await store.getState().settleHeldAnswers();
    await store.getState().sendHeldAnswer({ questionId: first.id });
    expect(sentTexts()).toEqual(['Only the total']);
    expect(draftOf()).toBe('');
  });

  it('closes the open save of the browser as he answers, not when it goes out', () => {
    answer({ question: first, text: 'No. Do not save anything there.' });

    expect(answerOpenQuestions).not.toHaveBeenCalled();
    expect(closesOfSave()).toEqual([['browser_saves_close', { args: { sessionId: session.id } }]]);
  });

  it('comes back with Undo: nothing is sent and the text is kept', async () => {
    answer({ question: first, text: 'Only the total' });

    expect(await undo()).toBe(true);
    await passHold();

    expect(sentTexts()).toEqual([]);
    expect(reasonOf()).toBe('open-question');
    expect(draftOf()).toBe('Only the total');
    expect(store.getState().undoneAnswer).toMatchObject({ questionId: first.id });
    expect(writtenAnswers.read()).toEqual([]);
  });

  it('sends the first one when you give a second, and only the newest is held', async () => {
    store.setState({ sessionOpenQuestions: { [session.id]: [first, second] } });
    answer({ question: first, text: 'Only the total' });
    answer({ question: second, text: 'January' });
    await vi.advanceTimersByTimeAsync(0);

    expect(sentTexts()).toEqual(['Only the total']);
    expect(store.getState().heldAnswers.map((entry) => entry.questionId)).toEqual([second.id]);
    expect(await undo()).toBe(true);
    await passHold();
    expect(sentTexts()).toEqual(['Only the total']);
  });

  it('is sent at once when Home, the workspace or the window goes', async () => {
    answer({ question: first, text: 'Only the total' });

    await store.getState().settleHeldAnswers();
    await passHold();

    expect(sentTexts()).toEqual(['Only the total']);
    expect(store.getState().heldAnswers).toEqual([]);
  });

  it('is not sent when the question ends elsewhere in those seconds, and says so', async () => {
    answer({ question: first, text: 'Only the total' });

    await store.getState().loadSessionOpenQuestions(session.id);
    await passHold();

    expect(sentTexts()).toEqual([]);
    expect(notices()).toContain("Your answer wasn't sent");
    expect(store.getState().undoNotices.at(-1)?.toast.action?.label).toBe('Copy your answer');
    const takeAnswerBack = vi.fn(async () => 'reopened' as const);
    store.setState({ takeAnswerBack });
    expect(await undo()).toBe(false);
    expect(takeAnswerBack).not.toHaveBeenCalled();
  });

  it('says so too when another window saved its answer first', async () => {
    answerOpenQuestions.mockRejectedValueOnce(new QuestionNotAskedError());
    answer({ question: first, text: 'Only the total' });

    await passHold();

    expect(notices()).toContain("Your answer wasn't sent");
    expect(store.getState().failedAnswers).toEqual({});
  });

  it('comes back with the reason when the send fails, and can be sent again', async () => {
    answerOpenQuestions.mockRejectedValueOnce(new Error('the database is locked'));
    answer({ question: first, text: 'Only the total' });

    await passHold();

    expect(reasonOf()).toBe('open-question');
    expect(store.getState().failedAnswers[first.id]).toBe('the database is locked');
    expect(draftOf()).toBe('Only the total');
    expect(writtenAnswers.read()).toEqual([]);
    expect(store.getState().holdAnswer({ sessionId: session.id, question: first })).toBe(true);
    expect(store.getState().failedAnswers).toEqual({});
    await passHold();
    expect(sentTexts()).toEqual(['Only the total', 'Only the total']);
  });

  it('tells when the answer is saved but the agent did not get it', async () => {
    const emitNotification = vi.fn(async () => undefined);
    store.setState({ emitNotification });
    answerOpenQuestions.mockImplementationOnce(async (_session, pairs, _asker, onPersisted) => {
      onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
      throw new OpenQuestionDeliveryError('The agent did not start.');
    });
    answer({ question: first, text: 'Only the total' });

    await passHold();

    expect(store.getState().heldAnswers).toEqual([]);
    expect(store.getState().failedAnswers).toEqual({});
    expect(emitNotification).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'The agent did not start.', sessionId: session.id }),
    );
  });

  it('takes a sent answer back while the agent has not started, with your text', async () => {
    const takeAnswerBack = vi.fn(async () => 'reopened' as const);
    store.setState({ takeAnswerBack });
    answer({ question: first, text: 'Only the total' });
    await passHold();
    expect(draftOf()).toBe('');

    expect(await undo()).toBe(true);

    expect(takeAnswerBack).toHaveBeenCalledTimes(1);
    expect(draftOf()).toBe('Only the total');
  });
});

describe('several answers ticked on one question', () => {
  const several: OpenQuestion = {
    ...first,
    selectMode: 'many',
    suggestedAnswers: ['Each line', 'The tax', 'The refund'],
  };
  const answerTwo = (): void => {
    answerDraft.takeBack({ questionId: several.id, ticks: ['Each line', 'The tax'] });
    store.getState().holdAnswer({ sessionId: session.id, question: several });
  };

  it('come back with Undo, also after they were sent and before the agent started', async () => {
    const takeAnswerBack = vi.fn(async () => 'reopened' as const);
    store.setState({ takeAnswerBack });
    answerTwo();
    await passHold();
    expect(sentTexts()).toEqual(['Each line, The tax']);
    expect(answerDraft.of({ questionId: several.id }).picks).toEqual([]);

    expect(await undo()).toBe(true);

    expect(answerDraft.of({ questionId: several.id }).picks).toEqual(['Each line', 'The tax']);
    await passHold();
    expect(sentTexts()).toEqual(['Each line, The tax']);
  });
});

describe('an answer the app closed on', () => {
  it('is written down while it is held and sent when the window opens again', async () => {
    answer({ question: first, text: 'Only the total' });
    expect(writtenAnswers.read()).toMatchObject([{ answer: 'Only the total' }]);
    vi.clearAllTimers();
    store.setState({ heldAnswers: [] });

    await store.getState().sendWrittenAnswers();
    await store.getState().sendWrittenAnswers();

    expect(sentTexts()).toEqual(['Only the total']);
    expect(writtenAnswers.read()).toEqual([]);
  });

  it('leaves the one another open window still holds, and takes it over later', async () => {
    answer({ question: first, text: 'Only the total' });
    const [entry] = store.getState().heldAnswers;
    if (entry === undefined) {
      throw new Error('nothing is held');
    }
    writtenAnswers.write({ entry, windowLabel: 'window-2' });
    vi.clearAllTimers();
    store.setState({ heldAnswers: [] });

    await store.getState().sendWrittenAnswers();
    expect(sentTexts()).toEqual([]);
    vi.setSystemTime(Date.now() + 60_000);
    await store.getState().sendWrittenAnswers();
    expect(sentTexts()).toEqual(['Only the total']);
  });

  it('says nothing when the window closed after the answer was saved', async () => {
    answer({ question: first, text: 'Only the total' });
    vi.clearAllTimers();
    store.setState({ heldAnswers: [], undoNotices: [] });
    answerOpenQuestions.mockRejectedValueOnce(new QuestionNotAskedError());
    getOpenQuestionById.mockResolvedValueOnce({ ...first, userAnswer: 'Only the total' });

    await store.getState().sendWrittenAnswers();

    expect(notices()).toEqual([]);
    expect(writtenAnswers.read()).toEqual([]);
  });

  it('keeps it for the next start when it cannot be sent', async () => {
    answer({ question: first, text: 'Only the total' });
    vi.clearAllTimers();
    store.setState({ heldAnswers: [] });
    answerOpenQuestions.mockRejectedValueOnce(new Error('the database is locked'));

    await store.getState().sendWrittenAnswers();

    expect(writtenAnswers.read()).toHaveLength(1);
  });
});

describe('the write itself', () => {
  it('does not deliver an answer that lost to another window', async () => {
    const sendTurn = vi.fn();
    await resetStoryStore();
    store.setState({
      sessions: [session],
      sessionOpenQuestions: { [session.id]: [first] },
      sendTurn,
    });
    markOpenQuestionAnswered.mockResolvedValueOnce(false);

    await expect(
      store
        .getState()
        .answerOpenQuestions(
          session.id,
          [{ id: first.id, text: first.text, answer: 'Only the total' }],
          null,
        ),
    ).rejects.toBeInstanceOf(QuestionNotAskedError);

    expect(sendTurn).not.toHaveBeenCalled();
  });
});
