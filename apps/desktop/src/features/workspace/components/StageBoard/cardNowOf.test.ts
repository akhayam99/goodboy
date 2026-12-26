// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { SessionStageInfo } from '@goodboy/types';
import { cardNowOf } from './cardNowOf';

type InfoParams = Partial<SessionStageInfo>;

const infoOf = (over: InfoParams): SessionStageInfo => ({
  stage: 'building',
  reason: 'no PR yet',
  addsFact: false,
  attention: null,
  prState: null,
  ...over,
});

type NowParams = {
  readonly info: InfoParams;
  readonly phrase?: string | null;
  readonly isArchived?: boolean;
};

const nowOf = ({ info, phrase = null, isArchived = false }: NowParams) =>
  cardNowOf({ info: infoOf(info), phrase, isArchived });

describe('cardNowOf, the one line about now', () => {
  it('says nothing when the lane already says it all', () => {
    expect(nowOf({ info: {} })).toBeNull();
  });

  it.each([
    ['open-question', '1 question for you', 'warning'],
    ['ci-failed', 'Checks failing', 'danger'],
    ['pr-approved', 'Approved, ready to merge', 'success'],
  ] as const)('gives %s its words and its tone', (attention, words, tone) => {
    expect(nowOf({ info: { stage: 'attention', attention } })).toEqual({
      words,
      tone,
      reason: attention,
      isLive: false,
    });
  });

  it('puts a question before a failed check, and both before the running agents', () => {
    const running = { stage: 'running', isRunning: true, runningCount: 2 } as const;

    expect(
      nowOf({ info: { ...running, otherReasons: ['ci-failed'], openQuestionCount: 1 } })?.reason,
    ).toBe('open-question');
    expect(nowOf({ info: { ...running, otherReasons: ['ci-failed'] } })?.reason).toBe('ci-failed');
  });

  it('says what the agent does, or how many run when it does not say', () => {
    const running = { stage: 'running', isRunning: true, runningCount: 2 } as const;

    expect(nowOf({ info: running, phrase: 'Running pnpm test in payments-api' })).toMatchObject({
      words: 'Running pnpm test in payments-api',
      tone: 'info',
      isLive: true,
    });
    expect(nowOf({ info: running })?.words).toBe('2 agents running');
    expect(nowOf({ info: { stage: 'running', isRunning: true } })?.words).toBe('1 agent running');
  });

  it('writes a plain fact without a tone, short when the number is already on the card', () => {
    const fact = { stage: 'review', addsFact: true, reason: 'draft PR #90' } as const;

    expect(nowOf({ info: { ...fact, shortReason: 'draft' } })).toMatchObject({
      words: 'Draft',
      tone: null,
    });
    expect(nowOf({ info: { ...fact, reason: '1 of 2 PRs merged' } })?.words).toBe(
      '1 of 2 PRs merged',
    );
    expect(nowOf({ info: { ...fact, shortReason: '' } })).toBeNull();
  });

  it('never speaks for an archived session', () => {
    expect(
      nowOf({ info: { stage: 'attention', attention: 'open-question' }, isArchived: true }),
    ).toBeNull();
  });
});
