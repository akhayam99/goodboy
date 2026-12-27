// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
const { listOpenQuestionsForSession } = vi.hoisted(() => ({
  listOpenQuestionsForSession: vi.fn(async (): Promise<ReadonlyArray<unknown>> => []),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({ listOpenQuestionsForSession }),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { HOLD_MS } from '../../store/slices/open-questions/held/holdTimers';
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

type AnswerCall = Parameters<ReturnType<StoryStore['getState']>['answerOpenQuestions']>;

const answerOpenQuestions = vi.fn(async (...[, pairs, , onPersisted]: AnswerCall) => {
  onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
});

const sentTexts = (): ReadonlyArray<string> =>
  answerOpenQuestions.mock.calls.flatMap(([, pairs]) => pairs.map((pair) => pair.answer));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  answerOpenQuestions.mockClear();
  useOpenQuestions.setState({ drafts: {}, staged: [] });
  vi.useFakeTimers();
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [] },
    sessionOpenQuestions: { [session.id]: [first, second] },
    answerOpenQuestions,
  });
  answerDraft.write({ questionId: first.id, text: 'Only the total' });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('an answer given while the chat holds others of the same agent', () => {
  it('takes them along', async () => {
    answerDraft.write({ questionId: second.id, text: 'January' });
    useOpenQuestions.getState().stageAnswer(second.id);

    store.getState().holdAnswer({ sessionId: session.id, question: first });
    await vi.advanceTimersByTimeAsync(HOLD_MS);

    expect(sentTexts()).toEqual(['January', 'Only the total']);
    expect(useOpenQuestions.getState().staged).toEqual([]);
  });

  it('opens again one meant for an agent, so it is not forgotten', async () => {
    useOpenQuestions.getState().setAnswerIntent(second.id, {
      kind: 'agent',
      hints: 'look at the ledger',
      routing: { provider: '', model: '', effort: 'medium' },
    });
    useOpenQuestions.getState().stageAnswer(second.id);

    store.getState().holdAnswer({ sessionId: session.id, question: first });
    await vi.advanceTimersByTimeAsync(HOLD_MS);

    expect(sentTexts()).toEqual(['Only the total']);
    expect(useOpenQuestions.getState().staged).toEqual([]);
    expect(useOpenQuestions.getState().drafts[second.id]?.answerIntent.kind).toBe('agent');
  });
});

describe.each([
  ['here', 'loadSessionOpenQuestions'],
  ['in another window', 'followSessionOpenQuestions'],
] as const)('the last other question closes %s while the chat holds an answer', (_, read) => {
  it('sends what the chat held, one time', async () => {
    useOpenQuestions.getState().stageAnswer(first.id);
    listOpenQuestionsForSession.mockResolvedValue([first]);

    await store.getState()[read](session.id);
    await store.getState()[read](session.id);
    await vi.advanceTimersByTimeAsync(HOLD_MS);

    expect(sentTexts()).toEqual(['Only the total']);
    expect(useOpenQuestions.getState().staged).toEqual([]);
  });

  it('keeps it while another one is still without an answer', async () => {
    const third = { ...second, id: brandId<OpenQuestionId>({ value: 'question-third' }) };
    store.setState({ sessionOpenQuestions: { [session.id]: [first, second, third] } });
    useOpenQuestions.getState().stageAnswer(first.id);
    listOpenQuestionsForSession.mockResolvedValue([first, third]);

    await store.getState()[read](session.id);
    await vi.advanceTimersByTimeAsync(HOLD_MS);

    expect(sentTexts()).toEqual([]);
    expect(useOpenQuestions.getState().staged).toEqual([first.id]);
  });
});
