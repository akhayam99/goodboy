// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { HOLD_MS } from '../../store/slices/open-questions/held/holdTimers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { openQuestionFor } from '../workspace/testing/sessionColumn';
import { answerDraft } from './answerDraft';
import { useOpenQuestions } from './components/QuestionsTab/useOpenQuestions';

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

const sentTexts = (): ReadonlyArray<string> =>
  answerOpenQuestions.mock.calls.flatMap(([, pairs]) => pairs.map((pair) => pair.answer));

const passHold = (): Promise<unknown> => vi.advanceTimersByTimeAsync(HOLD_MS);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  answerOpenQuestions.mockClear();
  answerDraft.drop({ questionId: first.id });
  answerDraft.drop({ questionId: second.id });
  vi.useFakeTimers();
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [] },
    answerOpenQuestions,
  });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('a held answer and the answers the chat still holds', () => {
  it('takes along what the chat still holds for the same agent', async () => {
    store.setState({ sessionOpenQuestions: { [session.id]: [first, second] } });
    answerDraft.write({ questionId: second.id, text: 'January' });
    useOpenQuestions.getState().stageAnswer(second.id);

    answer({ question: first, text: 'Only the total' });
    await passHold();

    expect(sentTexts()).toEqual(['January', 'Only the total']);
    expect(useOpenQuestions.getState().staged).toEqual([]);
  });

  it('opens again a question the chat meant for an agent, so it is not forgotten', async () => {
    store.setState({ sessionOpenQuestions: { [session.id]: [first, second] } });
    useOpenQuestions.getState().setAnswerIntent(second.id, {
      kind: 'agent',
      hints: 'look at the ledger',
      routing: { provider: '', model: '', effort: 'medium' },
    });
    useOpenQuestions.getState().stageAnswer(second.id);

    answer({ question: first, text: 'Only the total' });
    await passHold();

    expect(sentTexts()).toEqual(['Only the total']);
    expect(useOpenQuestions.getState().staged).toEqual([]);
    expect(useOpenQuestions.getState().drafts[second.id]?.answerIntent.kind).toBe('agent');
  });
});
