import type { IsoDateTime } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { SummarizerRound } from '../../../store/slices/summaries/state';
import { leadNotesNoticeOf } from './leadNotesNoticeOf';

const FINISHED = '2026-12-04T10:00:00.000Z' as IsoDateTime;

const round = (overrides: Partial<SummarizerRound>): SummarizerRound => ({
  finishedAt: FINISHED,
  mode: 'turn',
  turns: 1,
  provider: 'anthropic',
  model: 'haiku',
  effort: null,
  inputTokens: 0,
  outputTokens: 0,
  costUsd: 0,
  changed: { goal: false, decisions: 0, summary: false },
  ...overrides,
});

describe('leadNotesNoticeOf', () => {
  it('says nothing before any pass', () => {
    expect(leadNotesNoticeOf({ round: null, dismissedAt: null })).toEqual({
      isUpdated: false,
      newGoal: null,
    });
  });

  it('is quiet when the pass changed no note', () => {
    expect(leadNotesNoticeOf({ round: round({}), dismissedAt: null }).isUpdated).toBe(false);
  });

  it.each([
    ['the goal', { goal: true, decisions: 0, summary: false }],
    ['a decision', { goal: false, decisions: 1, summary: false }],
    ['the summary', { goal: false, decisions: 0, summary: true }],
  ])('says the notes changed when %s did', (_name, changed) => {
    expect(leadNotesNoticeOf({ round: round({ changed }), dismissedAt: null }).isUpdated).toBe(
      true,
    );
  });

  it('offers a new Lead only when the pass found a new goal', () => {
    expect(leadNotesNoticeOf({ round: round({}), dismissedAt: null }).newGoal).toBeNull();
    expect(
      leadNotesNoticeOf({
        round: round({ newGoal: 'Add invoices to Harborline.' }),
        dismissedAt: null,
      }).newGoal,
    ).toBe('Add invoices to Harborline.');
  });

  it('keeps Keep it here for that pass only', () => {
    const found = round({ newGoal: 'Add invoices to Harborline.' });

    expect(leadNotesNoticeOf({ round: found, dismissedAt: FINISHED }).newGoal).toBeNull();
    expect(
      leadNotesNoticeOf({
        round: { ...found, finishedAt: '2026-12-04T11:00:00.000Z' as IsoDateTime },
        dismissedAt: FINISHED,
      }).newGoal,
    ).toBe('Add invoices to Harborline.');
  });
});
