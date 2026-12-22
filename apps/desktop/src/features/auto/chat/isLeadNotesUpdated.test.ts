import { brandId, type IsoDateTime } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { SummarizerRound } from '../../../store/slices/summaries/state';
import { isLeadNotesUpdated } from './isLeadNotesUpdated';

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

describe('isLeadNotesUpdated', () => {
  it('says nothing before any pass', () => {
    expect(isLeadNotesUpdated({ round: null })).toBe(false);
  });

  it('is quiet when the pass changed no note', () => {
    expect(isLeadNotesUpdated({ round: round({}) })).toBe(false);
  });

  it.each([
    ['the goal', { goal: true, decisions: 0, summary: false }],
    ['a decision', { goal: false, decisions: 1, summary: false }],
    ['the summary', { goal: false, decisions: 0, summary: true }],
  ])('says the notes changed when %s did', (_name, changed) => {
    expect(isLeadNotesUpdated({ round: round({ changed }) })).toBe(true);
  });
});
