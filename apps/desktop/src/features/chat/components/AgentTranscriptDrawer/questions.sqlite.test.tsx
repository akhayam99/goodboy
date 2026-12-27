// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  insertAgent,
  insertOpenQuestion,
  insertSession,
  insertTurnEvent,
  insertWorkspace,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type ProviderRunId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { useOpenQuestions } from '../../../context/components/QuestionsTab/useOpenQuestions';
import { openQuestionFor } from '../../../workspace/testing/sessionColumn';
import { AgentTranscriptDrawer } from '.';

const workspace = buildStoryWorkspace({
  id: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
  name: 'Harborline',
  slug: 'harborline',
});
const session = aSession({ workspaceId: workspace.id });
const RESOLVER = brandId<AgentId>({ value: 'agent-resolver' });

const resolver = anAgent({
  id: RESOLVER,
  sessionId: session.id,
  name: 'resolve: retry backoff',
  kind: 'resolver',
  status: 'completed',
});

const rounding: OpenQuestion = {
  ...openQuestionFor({ sessionId: session.id }),
  createdByAgentId: RESOLVER,
  suggestedAnswers: ['Each line', 'Only the total'],
};
const months: OpenQuestion = {
  ...rounding,
  id: brandId<OpenQuestionId>({ value: 'question-months' }),
  text: 'And from which month?',
  suggestedAnswers: ['January', 'June'],
};

let store: StoryStore;

const heldTexts = (): ReadonlyArray<string> =>
  store.getState().heldAnswers.map((entry) => entry.answer);

const TURN = '[data-question-turn][data-armed]';

type TurnParams = {
  readonly answer: string;
};

const answerIn = ({ answer }: TurnParams): Promise<HTMLElement> =>
  waitFor(() => {
    const button = screen.getByRole('button', { name: answer });
    expect(button.closest(TURN)).not.toBeNull();
    return button;
  });

const later = (): void => {
  const now = performance.now();
  vi.spyOn(performance, 'now').mockReturnValue(now + 900);
};

beforeAll(async () => {
  installFakeResizeObserver();
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({});
  useOpenQuestions.setState({ drafts: {} });
  const db = await openStorySqlite();
  await insertWorkspace({ db, workspace });
  await insertSession(db, session);
  await insertAgent(db, resolver);
  await insertTurnEvent(db, {
    id: 'event-comment',
    sessionId: session.id,
    agentId: RESOLVER,
    event: {
      kind: 'user_text',
      runId: brandId<ProviderRunId>({ value: 'run-resolver' }),
      text: 'Back off after three failed retries',
      at: brandId<IsoDateTime>({ value: '2026-10-30T08:59:00.000Z' }),
    },
  });
  await insertOpenQuestion(db, rounding);
  await insertOpenQuestion(db, months);
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [session],
    currentSessionId: session.id,
    sessionPhaseRuns: { [session.id]: [resolver] },
    answerOpenQuestions: vi.fn(async () => undefined),
  });
  render(
    <ToastProvider>
      <AgentTranscriptDrawer sessionId={session.id} agentId={RESOLVER} onClose={() => undefined} />
    </ToastProvider>,
  );
});

afterEach(async () => {
  cleanup();
  await store.getState().settleHeldAnswers();
  vi.restoreAllMocks();
});

describe('two questions open in the drawer of a resolver', () => {
  it('a number answers the question that has the focus, not the first one', async () => {
    await answerIn({ answer: 'Each line' });
    const january = await answerIn({ answer: 'January' });
    later();
    act(() => january.focus());

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['June']);
  });

  it('a number still answers the first one when the focus is there', async () => {
    await answerIn({ answer: 'January' });
    const eachLine = await answerIn({ answer: 'Each line' });
    later();
    act(() => eachLine.focus());

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual(['Only the total']);
  });

  it('a number answers no question while the focus is on neither', async () => {
    await answerIn({ answer: 'Each line' });
    await answerIn({ answer: 'January' });
    later();

    await userEvent.keyboard('2');

    expect(heldTexts()).toEqual([]);
  });
});
