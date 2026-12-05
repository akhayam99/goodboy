// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
  type WorkflowRunId,
} from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryAgent,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { RunOpenQuestion } from '.';

const SESSION_ID = brandId<SessionId>({ value: 'session-harborline' });
const AGENT_ID = brandId<AgentId>({ value: 'agent-implementer' });
const RUN_ID = brandId<WorkflowRunId>({ value: 'run-ledger-core' });
const AT = brandId<IsoDateTime>({ value: '2026-10-30T09:00:00.000Z' });

type AskParams = Omit<Partial<OpenQuestion>, 'id'> & {
  readonly id: string;
  readonly text: string;
};

const ask = ({ id, text, ...rest }: AskParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: SESSION_ID,
  workflowRunId: RUN_ID,
  createdByAgentId: AGENT_ID,
  text,
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: AT,
  ...rest,
});

const WINDOW_QUESTION = ask({
  id: 'question-window',
  text: 'Should the export skip deliveries older than seven days?',
  suggestedAnswers: ['Skip them', 'Include them', 'Ask me per run'],
  recommendedAnswer: 'Skip them',
  selectMode: 'one',
});

const ACCOUNT_QUESTION = ask({
  id: 'question-account',
  text: 'Which Northwind accounts should the retries cover?',
  suggestedAnswers: ['Payments', 'Refunds', 'Payouts'],
  selectMode: 'many',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-30T09:01:00.000Z' }),
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ db_select: [], db_execute: { rowsAffected: 0 }, turn_quiet: [] });
});

afterEach(cleanup);

type MountParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const mount = async ({ questions }: MountParams) => {
  const navigate = vi.fn();
  act(() => {
    useAppStore.setState({
      sessionPhaseRuns: {
        [SESSION_ID]: [
          buildStoryAgent({
            id: AGENT_ID,
            sessionId: SESSION_ID,
            name: 'Implementer',
            status: 'blocked',
          }),
        ],
      },
      sessionOpenQuestions: { [SESSION_ID]: questions },
      navigate,
    });
  });
  render(
    <ToastProvider>
      <RunOpenQuestion sessionId={SESSION_ID} questions={questions} />
    </ToastProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  return navigate;
};

const accountCard = (): HTMLElement => {
  const card = document.querySelector<HTMLElement>(`[data-question-card="${ACCOUNT_QUESTION.id}"]`);
  if (card === null) {
    throw new Error('no card for the account question');
  }
  return card;
};

describe('the run page question', () => {
  it('opens each question as an answer field on the run page, with no box to leave for', async () => {
    const navigate = await mount({ questions: [WINDOW_QUESTION, ACCOUNT_QUESTION] });

    screen.getByRole('heading', { name: WINDOW_QUESTION.text });
    screen.getByRole('heading', { name: ACCOUNT_QUESTION.text });
    expect(screen.getAllByRole('radio', { name: 'Skip them' })).toHaveLength(1);
    expect(screen.getAllByRole('checkbox', { name: 'Payments' })).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('answers a question where it shows without leaving the run page', async () => {
    const navigate = await mount({ questions: [WINDOW_QUESTION, ACCOUNT_QUESTION] });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Refunds' }));
    fireEvent.click(within(accountCard()).getByRole('button', { name: 'Answer' }));

    within(accountCard()).getByText('Answered · sends with the rest');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('draws nothing without a question', async () => {
    await mount({ questions: [] });

    expect(document.querySelector('[data-run-open-question]')).toBeNull();
  });
});
