// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Agent, AgentId, OpenQuestion, OpenQuestionId } from '@goodboy/types';
import { buildQuestionsLens, questionGroupsOf, questionRowsOf } from './questionsLensModel';

type QuestionPatch = {
  readonly id: string;
  readonly isBlocking?: boolean;
  readonly answeredAt?: string;
};

const question = ({ id, isBlocking = false, answeredAt }: QuestionPatch): OpenQuestion =>
  ({
    id: id as OpenQuestionId,
    text: id,
    isBlocking,
    status: answeredAt === undefined ? 'open' : 'answered',
    createdAt: '2026-09-28T10:00:00.000Z',
    answeredAt,
  }) as unknown as OpenQuestion;

const DELEGATE = {
  id: 'delegate' as AgentId,
  ordinal: 1,
  status: 'running',
  sourceKind: 'open_question',
  sourceThreadId: 'q3',
} as unknown as Agent;

const OPEN = [
  question({ id: 'q1', isBlocking: true }),
  question({ id: 'q2' }),
  question({ id: 'q3' }),
];
const ANSWERED = [
  question({ id: 'a1', answeredAt: '2026-09-28T09:00:00.000Z' }),
  question({ id: 'a2', answeredAt: '2026-09-28T09:30:00.000Z' }),
];

const ids = (rows: ReadonlyArray<{ readonly question: OpenQuestion }>) =>
  rows.map((row) => row.question.id);

describe('buildQuestionsLens', () => {
  const model = buildQuestionsLens({
    open: OPEN,
    answered: ANSWERED,
    agents: [DELEGATE],
    heldIds: ['q2' as OpenQuestionId],
  });

  it('keeps waiting only the questions with no answer on its way and no delegate', () => {
    expect(ids(model.waiting)).toEqual(['q1']);
    expect(ids(model.delegated)).toEqual(['q3']);
    expect(model.blockingCount).toBe(1);
  });

  it('puts the answers on their way first under Answered, then the sent ones newest first', () => {
    expect(ids(model.recent)).toEqual(['q2']);
    expect(ids(model.answered)).toEqual(['a2', 'a1']);
  });

  it('groups the page into Needs you (yours, then an agent answering) and Answered', () => {
    const groups = questionGroupsOf({ model });
    expect(ids(groups.waiting)).toEqual(['q1', 'q3']);
    expect(ids(groups.answered)).toEqual(['q2', 'a2', 'a1']);
    expect(ids(questionRowsOf({ model }))).toEqual(['q1', 'q3', 'q2', 'a2', 'a1']);
  });
});
