// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  brandId,
  type IsoDateTime,
  type OpenQuestionId,
  type ProviderRunId,
  type SessionId,
} from '@goodboy/types';
import { gAgent } from '../../../auto/testing/runGraphFixtures';
import { actionCardsOf } from '../next/actionCardsOf';
import { needsYouItemsOf } from '../../components/SessionOverviewPane/needsYouItemsOf';
import { waitRowsOf } from './waitRowsOf';

const implementer = { ...gAgent({ key: 'a', kind: 'implementer' }), name: 'Implementer' };

const CARDS = actionCardsOf({
  owners: [],
  suggestions: [
    {
      id: 'approve-tool:agent-b',
      kind: 'approve-tool',
      priority: 1,
      band: 0,
      title: 'Approve a command',
      detail: 'Tester wants to run Bash',
      sessionId: brandId<SessionId>({ value: 'session-harborline' }),
      targetKey: 'agent:agent-b',
      fingerprint: 'approve-tool:b',
      payload: {
        agentId: gAgent({ key: 'b' }).id,
        agentLabel: 'Tester',
        toolUseId: 'tool-b',
        toolName: 'Bash',
      },
    },
  ],
  autoTargets: [],
});

const ITEMS = needsYouItemsOf({
  moves: CARDS,
  questions: [],
  permission: {
    agentId: implementer.id,
    mountId: null,
    ask: {
      kind: 'permission_request',
      key: 'run-1:tool-a',
      runId: brandId<ProviderRunId>({ value: 'run-1' }),
      toolUseId: 'tool-a',
      toolName: 'Bash',
      input: { command: 'pnpm test credits' },
      at: brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' }),
    },
  },
  leadWaits: [
    { id: 'ask-1', rootAgentId: implementer.id, title: 'Push this branch?', meta: 'Lead · hl/fix' },
  ],
  browserAsk: null,
});

describe('waitRowsOf', () => {
  it('gives a row to everything that waits for you, with what it wants', () => {
    expect(
      waitRowsOf({ items: ITEMS, agents: [implementer], kindOverrides: {} }).map(
        ({ title, detail }) => [title, detail],
      ),
    ).toEqual([
      ['Approve a command', 'Tester wants to run Bash'],
      ['Implementer wants to run a command', 'pnpm test credits'],
      ['Push this branch?', 'Lead · hl/fix'],
    ]);
  });

  it('leaves the questions to their own rows', () => {
    const question = {
      kind: 'question',
      id: 'question:q1',
      question: {
        id: brandId<OpenQuestionId>({ value: 'q1' }),
        sessionId: implementer.sessionId,
        text: 'Which branch?',
        suggestedAnswers: [],
        isBlocking: false,
        userAnswer: null,
        status: 'open',
        createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:00:00.000Z' }),
      },
    } as const;
    expect(waitRowsOf({ items: [question], agents: [], kindOverrides: {} })).toEqual([]);
  });
});
