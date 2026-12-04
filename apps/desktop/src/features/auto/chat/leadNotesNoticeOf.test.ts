import { brandId, type IsoDateTime } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { SummarizerRound } from '../../../store/slices/summaries/state';
import { leadNotesNoticeOf } from './leadNotesNoticeOf';

const FINISHED = brandId<IsoDateTime>({ value: '2026-12-04T10:00:00.000Z' });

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
    expect(leadNotesNoticeOf({ round: null, dismissedGoal: null })).toEqual({
      isUpdated: false,
      newGoal: null,
    });
  });

  it('is quiet when the pass changed no note', () => {
    expect(leadNotesNoticeOf({ round: round({}), dismissedGoal: null }).isUpdated).toBe(false);
  });

  it.each([
    ['the goal', { goal: true, decisions: 0, summary: false }],
    ['a decision', { goal: false, decisions: 1, summary: false }],
    ['the summary', { goal: false, decisions: 0, summary: true }],
  ])('says the notes changed when %s did', (_name, changed) => {
    expect(leadNotesNoticeOf({ round: round({ changed }), dismissedGoal: null }).isUpdated).toBe(
      true,
    );
  });

  it('offers a new Lead only when the pass found a new goal', () => {
    expect(leadNotesNoticeOf({ round: round({}), dismissedGoal: null }).newGoal).toBeNull();
    expect(
      leadNotesNoticeOf({
        round: round({ newGoal: 'Add invoices to Harborline.' }),
        dismissedGoal: null,
      }).newGoal,
    ).toBe('Add invoices to Harborline.');
  });

  it('keeps Keep it here for that goal, and offers a different one', () => {
    const found = round({ newGoal: 'Add invoices to Harborline.' });

    expect(
      leadNotesNoticeOf({ round: found, dismissedGoal: 'Add invoices to Harborline.' }).newGoal,
    ).toBeNull();
    expect(
      leadNotesNoticeOf({
        round: {
          ...found,
          finishedAt: brandId<IsoDateTime>({ value: '2026-12-04T11:00:00.000Z' }),
        },
        dismissedGoal: 'Add invoices to Harborline.',
      }).newGoal,
    ).toBeNull();
    expect(
      leadNotesNoticeOf({ round: found, dismissedGoal: 'Move ledger-core to cents.' }).newGoal,
    ).toBe('Add invoices to Harborline.');
  });
});
