// @vitest-environment happy-dom
import { selectIsAskOpen } from '../../store/slices/ask/selectIsAskOpen';
import { selectDetailDrawer } from '../../store/slices/drawer/selectDetailDrawer';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {
  brandId,
  type OpenQuestion,
  type OpenQuestionId,
  type SearchHit,
  type SessionId,
  type WorkflowRunId,
} from '@goodboy/types';
import { TEST_NOW, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { sessionPlace } from '../../store/slices/navigation/place';
import { QUESTION_KIND } from '../actions/kinds/question';
import { WORKFLOW_RUN_KIND } from '../actions/kinds/workflowRun';
import type { ActionEnv } from '../actions/types';
import { useOpenAgentQuestion } from '../context/hooks/useOpenAgentQuestion';
import { focusQuestionAnswer } from '../context/focusQuestionAnswer';
import { openSearchHit } from '../search/openSearchHit';
import { attentionPlace } from './attentionPlace';
import { openQuestion } from './openQuestion';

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

const SESSION = brandId<SessionId>({ value: 'session-ledger-core' });
const FIRST = brandId<OpenQuestionId>({ value: 'question-first' });
const SECOND = brandId<OpenQuestionId>({ value: 'question-second' });
const RUN = brandId<WorkflowRunId>({ value: 'run-ledger-core' });

const RUN_PLACE = sessionPlace({
  sessionId: SESSION,
  lens: 'workflows',
  target: { kind: 'run', runId: RUN },
});

let useAppStore: StoryStore;

const env: ActionEnv = {
  getState: () => useAppStore.getState(),
  showToast: vi.fn(),
  copyText: async () => undefined,
  origin: 'menu',
  anchorKey: null,
  viewing: null,
};

type QuestionParams = {
  readonly id: OpenQuestionId;
  readonly workflowRunId?: WorkflowRunId;
};

const questionOf = ({ id, workflowRunId }: QuestionParams): OpenQuestion =>
  JSON.parse(
    JSON.stringify({
      id,
      sessionId: SESSION,
      createdByAgentId: null,
      workflowRunId,
      text: 'Which queue should the retries run on?',
      suggestedAnswers: ['The retry queue', 'The main queue'],
      isBlocking: false,
      userAnswer: null,
      status: 'open',
      createdAt: TEST_NOW,
    }),
  );

const seed = () => {
  useAppStore.setState({
    sessions: [aSession({ id: SESSION })],
    currentSessionId: SESSION,
    sessionPhaseRuns: { [SESSION]: [] },
    sessionOpenQuestions: {
      [SESSION]: [questionOf({ id: FIRST }), questionOf({ id: SECOND, workflowRunId: RUN })],
    },
    setCurrentSession: async () => undefined,
  });
  useAppStore.getState().navigate({ to: sessionPlace({ sessionId: SESSION }) });
};

const state = () => useAppStore.getState();

const topPlace = () => {
  const stack = state().navigation[state().currentWorkspaceId ?? ''];
  return stack?.entries[stack.index]?.place;
};

const landedOnOverview = (): void => {
  expect(state().activeLens[SESSION] ?? null).toBeNull();
  expect(state().drawer ?? null).toBeNull();
};

const searchHit = ({ questionId }: { readonly questionId: OpenQuestionId }): SearchHit => ({
  docId: `question:${questionId}`,
  kind: 'question',
  refId: questionId,
  workspaceId: null,
  sessionId: SESSION,
  sessionTitle: 'Guard the settlement batch',
  agentId: null,
  agentName: null,
  mountId: null,
  provider: null,
  container: null,
  status: null,
  ordinal: null,
  url: null,
  isArchived: false,
  occurredAt: TEST_NOW,
  title: [{ text: 'Which queue should the retries run on?', isMatch: false }],
  snippet: [],
});

type Door = {
  readonly name: string;
  readonly open: ({ questionId }: { readonly questionId: OpenQuestionId }) => Promise<void> | void;
};

const BOARD_DOOR = 'the board, the banner and the Now chip';

const DOORS: ReadonlyArray<Door> = [
  {
    name: 'the Answer button of a run row',
    open: ({ questionId }) => openQuestion({ state: state(), sessionId: SESSION, questionId }),
  },
  {
    name: 'the palette and the object menu (Open question)',
    open: async ({ questionId }) => {
      const action = QUESTION_KIND.actions.find((candidate) => candidate.id === 'question.open');
      await action?.run({
        facts: { sessionId: SESSION, questionId, asker: null },
        env,
        choice: null,
      });
    },
  },
  {
    name: 'the run menu Answer',
    open: async ({ questionId }) => {
      const action = WORKFLOW_RUN_KIND.actions.find(
        (candidate) => candidate.id === 'workflowRun.answer',
      );
      const facts = JSON.parse(JSON.stringify({ sessionId: SESSION, openQuestionId: questionId }));
      await action?.run({ facts, env, choice: null });
    },
  },
  {
    name: 'a Needs you row, with or without an asker',
    open: ({ questionId }) => {
      const { result } = renderHook(() => useOpenAgentQuestion({ sessionId: SESSION }));
      result.current({ question: { id: questionId, createdByAgentId: null } });
    },
  },
  {
    name: 'a search hit on a question',
    open: async ({ questionId }) => {
      await openSearchHit({ hit: searchHit({ questionId }), query: 'queue' });
    },
  },
  {
    name: 'an Ask chip',
    open: ({ questionId }) => focusQuestionAnswer({ sessionId: SESSION, questionId }),
  },
  {
    name: BOARD_DOOR,
    open: ({ questionId }) => {
      const place = attentionPlace({
        state: {
          ...state(),
          sessionOpenQuestions: { [SESSION]: [questionOf({ id: questionId })] },
        },
        sessionId: SESSION,
        reason: 'open-question',
      });
      state().navigate({ to: place });
    },
  },
];

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seed();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('every door to a question', () => {
  for (const door of DOORS) {
    it(`lands on the Overview from ${door.name} when the question has no run`, async () => {
      await door.open({ questionId: FIRST });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60);
      });

      landedOnOverview();
    });
  }

  for (const door of DOORS.filter((candidate) => candidate.name !== BOARD_DOOR)) {
    it(`asks the tile of that question to take focus from ${door.name}`, async () => {
      await door.open({ questionId: SECOND });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60);
      });

      expect(state().questionFocusTarget).toBe(SECOND);
    });
  }

  for (const door of DOORS.filter((candidate) => candidate.name !== BOARD_DOOR)) {
    it(`lands on the run of the question from ${door.name}`, async () => {
      await door.open({ questionId: SECOND });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60);
      });

      expect(topPlace()).toEqual(RUN_PLACE);
    });
  }

  it('keeps the Answer of a run header on the run page', async () => {
    await act(async () => {
      state().navigate({ to: RUN_PLACE });
    });
    const { result } = renderHook(() => useOpenAgentQuestion({ sessionId: SESSION }));

    await act(async () => {
      result.current({ question: { id: SECOND, createdByAgentId: null } });
    });

    expect(topPlace()).toEqual(RUN_PLACE);
    expect(state().drawer ?? null).toBeNull();
    expect(state().questionFocusTarget).toBe(SECOND);
  });

  it('opens no drawer, so the answer is given where the question shows', async () => {
    await act(async () => {
      openQuestion({ state: state(), sessionId: SESSION, questionId: FIRST });
    });

    expect(state().drawer ?? null).toBeNull();
  });

  it('keeps the Ask panel open when a chip names a question', async () => {
    await act(async () => {
      state().openAsk({ sessionId: SESSION });
      focusQuestionAnswer({ sessionId: SESSION, questionId: FIRST });
    });

    expect(selectIsAskOpen({ state: state(), sessionId: SESSION })).toBe(true);
    expect(selectDetailDrawer({ state: state() })).toBeNull();
  });

  it('saves the Overview as the address, not a question', async () => {
    await act(async () => {
      openQuestion({ state: state(), sessionId: SESSION, questionId: FIRST });
    });

    const stack = state().navigation[state().currentWorkspaceId ?? ''];
    const top = stack?.entries[stack.index];

    expect(top?.place).toEqual(sessionPlace({ sessionId: SESSION }));
  });
});
