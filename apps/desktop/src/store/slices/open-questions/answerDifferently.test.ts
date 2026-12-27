// @vitest-environment node

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

type State = ReturnType<StoryStore['getState']>;

const SESSION_ID = brandId<SessionId>({ value: 'session-northwind' });
const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const DELEGATE = brandId<AgentId>({ value: 'agent-delegate' });
const QUESTION = brandId<OpenQuestionId>({ value: 'oq-runner' });

let useAppStore: StoryStore;
let sendTurn: ReturnType<typeof vi.fn<State['sendTurn']>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const answeredBy = (source: 'agent' | 'user'): OpenQuestion => ({
  id: QUESTION,
  sessionId: SESSION_ID,
  text: 'Which test runner does payments-api use?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: 'Vitest, from package.json',
  status: 'answered',
  createdByAgentId: LEAD,
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
  answeredAt: brandId<IsoDateTime>({ value: '2026-12-05T09:01:00.000Z' }),
  answerDeliveredAt: brandId<IsoDateTime>({ value: '2026-12-05T09:01:05.000Z' }),
  answerSource: source,
  ...(source === 'agent' && { answeredByAgentId: DELEGATE }),
});

const answerDifferently = (text: string) =>
  useAppStore.getState().answerDifferently({ sessionId: SESSION_ID, questionId: QUESTION, text });

const sentContent = (): string => String(sendTurn.mock.calls[0]?.[0]?.content ?? '');

beforeEach(async () => {
  await resetStoryStore();
  sendTurn = vi.fn<State['sendTurn']>(async ({ onStarted }) => {
    onStarted?.();
    return { blockedOverBudget: false };
  });
  useAppStore.setState({
    sendTurn,
    sessionAnsweredQuestions: { [SESSION_ID]: [answeredBy('agent')] },
  });
});

describe('Answer differently', () => {
  it('sends your answer as the next turn after the Lead already acted, and rolls nothing back', async () => {
    const result = await answerDifferently('Jest, the monorepo pins it');

    expect(result).toBe('sent');
    expect(sendTurn).toHaveBeenCalledTimes(1);
    expect(sendTurn.mock.calls[0]?.[0]).toMatchObject({ sessionId: SESSION_ID, agentId: LEAD });
    expect(sentContent()).toContain('Which test runner does payments-api use?');
    expect(sentContent()).toContain('An agent answered for me: Vitest, from package.json');
    expect(sentContent()).toContain('My answer instead: Jest, the monorepo pins it');
    expect(sentContent()).toContain('Keep what is done unless my answer changes it');
    expect(useAppStore.getState().sessionAnsweredQuestions[SESSION_ID]).toEqual([
      answeredBy('agent'),
    ]);
    expect(useAppStore.getState().sessionOpenQuestions[SESSION_ID] ?? []).toEqual([]);
  });

  it('keeps your answer when the turn is refused, and sends it on the retry', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: true });

    expect(await answerDifferently('Jest')).toBe('failed');
    expect(await answerDifferently('Jest')).toBe('sent');
    expect(sendTurn).toHaveBeenCalledTimes(2);
  });

  it('does not call it sent when the turn ends before it starts', async () => {
    sendTurn.mockResolvedValueOnce({ blockedOverBudget: false });

    expect(await answerDifferently('Jest')).toBe('failed');
  });

  it('refuses a question you answered yourself, or an empty answer', async () => {
    expect(await answerDifferently('   ')).toBe('refused');
    useAppStore.setState({ sessionAnsweredQuestions: { [SESSION_ID]: [answeredBy('user')] } });

    expect(await answerDifferently('Jest')).toBe('refused');
    expect(sendTurn).not.toHaveBeenCalled();
  });
});
