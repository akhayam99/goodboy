import { describe, expect, it } from 'vitest';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type WorkflowRunId,
} from '@goodboy/types';
import { branchRunNeedOf, waitingQuestionOf } from './branchRunNeedOf';
import { aSessionRun } from './testing/aSessionRun';

const AT = (value: string) => brandId<IsoDateTime>({ value });

type QuestionParams = {
  readonly id: string;
  readonly askerId: string;
  readonly createdAt?: string;
  readonly isBlocking?: boolean;
  readonly status?: OpenQuestion['status'];
};

const questionOf = ({
  id,
  askerId,
  createdAt = '2026-11-07T10:00:00.000Z',
  isBlocking = false,
  status = 'open',
}: QuestionParams): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: id }),
  sessionId: brandId<OpenQuestion['sessionId']>({ value: 'session-acme' }),
  createdByAgentId: brandId<AgentId>({ value: askerId }),
  text: `Question ${id}`,
  suggestedAnswers: [],
  isBlocking,
  userAnswer: null,
  status,
  createdAt: AT(createdAt),
});

const WAITING = aSessionRun({ id: 'ledger-core', dot: 'needsYou', stateWord: 'Needs you' });

describe('branchRunNeedOf', () => {
  it('names Answer and the question for a waiting run whose agent asked', () => {
    const question = questionOf({ id: 'retries', askerId: 'agent-ledger-core' });

    expect(branchRunNeedOf({ run: WAITING, questions: [question] })).toEqual({
      kind: 'answer',
      question,
    });
  });

  it('offers Review for a waiting run with no question', () => {
    expect(branchRunNeedOf({ run: WAITING, questions: [] })).toEqual({ kind: 'review' });
  });

  it('ignores a question that is answered or asked by another run', () => {
    const questions = [
      questionOf({ id: 'done', askerId: 'agent-ledger-core', status: 'answered' }),
      questionOf({ id: 'other', askerId: 'agent-northwind' }),
    ];

    expect(branchRunNeedOf({ run: WAITING, questions })).toEqual({ kind: 'review' });
  });

  it('offers Continue for a waiting run that can be continued', () => {
    const verb = {
      kind: 'continue',
      agentId: brandId<AgentId>({ value: 'agent-ledger-core' }),
    } as const;
    const run = aSessionRun({ id: 'ledger-core', dot: 'failed', stateWord: 'Failed', verb });

    expect(branchRunNeedOf({ run, questions: [] })).toEqual({ kind: 'verb', verb });
  });

  it('offers Start for a waiting run whose next step can start', () => {
    const verb = {
      kind: 'start',
      agentId: brandId<AgentId>({ value: 'agent-ledger-core' }),
    } as const;
    const run = aSessionRun({ id: 'ledger-core', dot: 'needsYou', stateWord: 'Ready', verb });

    expect(branchRunNeedOf({ run, questions: [] })).toEqual({ kind: 'verb', verb });
  });

  it('offers Start for a waiting run that is queued to start', () => {
    const verb = {
      kind: 'startRun',
      runId: brandId<WorkflowRunId>({ value: 'ledger-core' }),
    } as const;
    const run = aSessionRun({ id: 'ledger-core', dot: 'needsYou', stateWord: 'Ready', verb });

    expect(branchRunNeedOf({ run, questions: [] })).toEqual({ kind: 'verb', verb });
  });

  it('offers Continue for a waiting orchestrated run that stalled', () => {
    const verb = {
      kind: 'continueRun',
      runId: brandId<WorkflowRunId>({ value: 'ledger-core' }),
    } as const;
    const run = aSessionRun({ id: 'ledger-core', dot: 'failed', stateWord: 'Failed', verb });

    expect(branchRunNeedOf({ run, questions: [] })).toEqual({ kind: 'verb', verb });
  });

  it('offers no verb for a run that works and has nothing to continue', () => {
    expect(branchRunNeedOf({ run: aSessionRun({ id: 'northwind' }), questions: [] })).toBeNull();
  });

  it('offers no verb for an archived run', () => {
    const run = aSessionRun({ id: 'acme', isArchived: true, dot: 'needsYou' });

    expect(branchRunNeedOf({ run, questions: [] })).toBeNull();
  });

  it('picks the blocking question first, then the oldest', () => {
    const early = questionOf({
      id: 'early',
      askerId: 'agent-ledger-core',
      createdAt: '2026-11-07T09:00:00.000Z',
    });
    const late = questionOf({
      id: 'late',
      askerId: 'agent-ledger-core',
      createdAt: '2026-11-07T11:00:00.000Z',
    });
    const blocking = questionOf({
      id: 'blocking',
      askerId: 'agent-ledger-core',
      createdAt: '2026-11-07T12:00:00.000Z',
      isBlocking: true,
    });

    expect(waitingQuestionOf({ run: WAITING, questions: [late, early] })?.id).toBe(early.id);
    expect(waitingQuestionOf({ run: WAITING, questions: [late, blocking, early] })?.id).toBe(
      blocking.id,
    );
  });
});
