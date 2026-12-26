// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type IsoDateTime, type OpenQuestionId, type SessionId } from '@goodboy/types';
import { arrivalOf } from './arrivalOf';
import type { NeedsYouItem } from './needsYouItemsOf';

const QUESTION: NeedsYouItem = {
  kind: 'question',
  id: 'question:oq-1',
  question: {
    id: brandId<OpenQuestionId>({ value: 'oq-1' }),
    sessionId: brandId<SessionId>({ value: 'session-harborline' }),
    text: 'Which queue?',
    suggestedAnswers: [],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: brandId<IsoDateTime>({ value: '2026-12-25T10:00:00.000Z' }),
  },
};

const QUIET = {
  needsYou: [],
  shownIds: [],
  hasNewFailure: false,
  hasNewWork: false,
  hasNewStep: false,
};

describe('arrivalOf', () => {
  it('is nothing while everything is on the page', () => {
    expect(arrivalOf(QUIET)).toBeNull();
    expect(arrivalOf({ ...QUIET, needsYou: [QUESTION], shownIds: [QUESTION.id] })).toBeNull();
  });

  it('names what needs the person before a step and before new work', () => {
    const all = {
      needsYou: [QUESTION],
      shownIds: [],
      hasNewFailure: false,
      hasNewWork: true,
      hasNewStep: true,
    };

    expect(arrivalOf({ ...all, hasNewFailure: true })).toBe('failure');
    expect(arrivalOf(all)).toBe('question');
    expect(arrivalOf({ ...all, needsYou: [] })).toBe('step');
    expect(arrivalOf({ ...all, needsYou: [], hasNewStep: false })).toBe('work');
  });
});
