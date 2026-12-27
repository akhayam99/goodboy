// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type IsoDateTime, type OpenQuestion } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { openQuestionFor } from '../../../../workspace/testing/sessionColumn';
import { groupedAnswersOf } from './groupedAnswersOf';

const ASKER = brandId<AgentId>({ value: 'agent-implementer' });
const AT = brandId<IsoDateTime>({ value: '2026-12-26T09:00:00.000Z' });

const asked = (facts: Partial<OpenQuestion> = {}): OpenQuestion => ({
  ...openQuestionFor({ sessionId: aSession().id }),
  createdByAgentId: ASKER,
  ...facts,
});

const answered = (facts: Partial<OpenQuestion> = {}): OpenQuestion =>
  asked({ status: 'answered', userAnswer: 'Only the total', ...facts });

describe('groupedAnswersOf', () => {
  it('keeps a saved answer while its agent still waits for another one', () => {
    const saved = answered();

    expect(groupedAnswersOf({ answered: [saved], open: [asked()] })).toEqual([saved]);
  });

  it('leaves out an old answer its agent went past, which never goes out', () => {
    expect(
      groupedAnswersOf({ answered: [answered({ isAnswerLeftBehind: true })], open: [asked()] }),
    ).toEqual([]);
  });

  it('leaves out one that reached the agent, and one with nothing left to wait for', () => {
    expect(
      groupedAnswersOf({ answered: [answered({ answerDeliveredAt: AT })], open: [asked()] }),
    ).toEqual([]);
    expect(groupedAnswersOf({ answered: [answered()], open: [] })).toEqual([]);
    expect(
      groupedAnswersOf({
        answered: [answered()],
        open: [asked({ createdByAgentId: brandId<AgentId>({ value: 'agent-scout' }) })],
      }),
    ).toEqual([]);
  });
});
