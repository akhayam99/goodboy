import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { aDelegation, aView } from '../../auto/testing/autoViewFixtures';
import { childQuestionEntriesOf } from './childQuestionEntriesOf';

const CHILD = brandId<AgentId>({ value: 'agent-child' });
const OTHER = brandId<AgentId>({ value: 'agent-other' });

type QuestionParams = {
  readonly id: string;
  readonly agentId: AgentId;
  readonly status: OpenQuestion['status'];
};

const questionOf = ({ id, agentId, status }: QuestionParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: brandId<SessionId>({ value: 'session-one' }),
  createdByAgentId: agentId,
  text: 'How many retries count as stuck?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status,
  createdAt: brandId<IsoDateTime>({ value: '2026-10-13T12:18:00.000Z' }),
});

const view = aView({
  delegations: [
    { ...aDelegation({ key: 'one', role: 'implementer', state: 'running' }), childAgentId: CHILD },
  ],
});

describe('childQuestionEntriesOf', () => {
  it('keeps the open questions an auto child asked, with no lane of their own', () => {
    const entries = childQuestionEntriesOf({
      views: [view],
      questions: [
        questionOf({ id: 'q-child', agentId: CHILD, status: 'open' }),
        questionOf({ id: 'q-other', agentId: OTHER, status: 'open' }),
        questionOf({ id: 'q-done', agentId: CHILD, status: 'answered' }),
      ],
    });

    expect(entries.map((entry) => entry.id)).toEqual(['question:q-child']);
    expect(entries[0]?.lane).toBeNull();
  });
});
