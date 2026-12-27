// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { HOLD_MS } from '../../../../store/slices/open-questions/held/holdTimers';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { openQuestionFor } from '../../../workspace/testing/sessionColumn';
import { OpenQuestionCluster } from './OpenQuestionCluster';

const READY_MS = 1_000;

const session = aSession();

const rounding: OpenQuestion = {
  ...openQuestionFor({ sessionId: session.id }),
  suggestedAnswers: ['Each line', 'Only the total'],
};

const months: OpenQuestion = {
  ...rounding,
  id: brandId<OpenQuestionId>({ value: 'question-months' }),
  text: 'And from which month?',
  suggestedAnswers: ['January', 'June'],
};

let store: StoryStore;

type AnswerCall = Parameters<ReturnType<StoryStore['getState']>['answerOpenQuestions']>;

const answerOpenQuestions = vi.fn(async (...[, pairs, , onPersisted]: AnswerCall) => {
  onPersisted?.({ questionIds: pairs.map((pair) => pair.id) });
});

const sentTexts = (): ReadonlyArray<string> =>
  answerOpenQuestions.mock.calls.flatMap(([, pairs]) => pairs.map((pair) => pair.answer));

const pass = (ms: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

type AskParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const ask = async ({ questions }: AskParams): Promise<void> => {
  store.setState({ sessionOpenQuestions: { [session.id]: questions } });
  render(
    <ToastProvider>
      <OpenQuestionCluster questions={questions} sessionId={session.id} />
    </ToastProvider>,
  );
  await pass(READY_MS);
};

const press = (name: string): boolean => fireEvent.click(screen.getByRole('button', { name }));

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  answerOpenQuestions.mockClear();
  useOpenQuestions.setState({ drafts: {} });
  vi.useFakeTimers();
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [] },
    answerOpenQuestions,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('an answer given in the chat', () => {
  it('goes out one time, five seconds after one press', async () => {
    await ask({ questions: [rounding] });

    press('Only the total');
    await pass(HOLD_MS - 1);
    expect(sentTexts()).toEqual([]);
    await pass(HOLD_MS * 3);

    expect(sentTexts()).toEqual(['Only the total']);
  });

  it('goes out one time when the answer is pressed twice', async () => {
    await ask({ questions: [rounding] });

    const answer = screen.getByRole('button', { name: 'Only the total' });
    fireEvent.click(answer);
    fireEvent.click(answer);
    await pass(HOLD_MS * 3);

    expect(sentTexts()).toEqual(['Only the total']);
  });

  it('goes out one time when two cards of the same question are on the page', async () => {
    await ask({ questions: [rounding] });
    render(<OpenQuestionCluster questions={[rounding]} sessionId={session.id} />);
    await pass(READY_MS);

    const [first, second] = screen.getAllByRole('button', { name: 'Only the total' });
    fireEvent.click(first ?? document.body);
    fireEvent.click(second ?? document.body);
    await pass(HOLD_MS * 3);

    expect(sentTexts()).toEqual(['Only the total']);
  });

  it('goes out one time for each question of the same agent', async () => {
    await ask({ questions: [rounding, months] });

    press('Only the total');
    press('June');
    await pass(HOLD_MS * 3);

    expect(sentTexts()).toEqual(['Only the total', 'June']);
  });

  it('goes out only as the last one after an Undo', async () => {
    await ask({ questions: [rounding] });

    press('Only the total');
    const [held] = store.getState().heldAnswers;
    if (held !== undefined) {
      await act(async () => void (await store.getState().undoHeldAnswer({ entry: held })));
    }
    await pass(READY_MS);
    expect(sentTexts()).toEqual([]);
    press('Each line');
    await pass(HOLD_MS * 3);

    expect(sentTexts()).toEqual(['Each line']);
  });
});
