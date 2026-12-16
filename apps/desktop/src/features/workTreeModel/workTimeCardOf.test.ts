// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorkTime } from './workTime';
import { workTimeCardOf } from './workTimeCardOf';

const RUNNING: WorkTime = {
  label: '3-8m left',
  detail: 'Running 2m. Usually 5-10m.',
  facts: [
    { label: 'Running', value: '2m' },
    { label: 'Usually', value: '5-10m' },
  ],
  footnote: 'Based on 12 similar steps.',
  progress: 0.2,
  headline: '2m · 3-8m left',
  note: null,
  isMuchLonger: false,
};

const PLAIN: WorkTime = {
  label: '4m',
  detail: 'Four minutes.',
  facts: [],
  footnote: 'Estimated',
  progress: null,
  headline: '4m',
  note: null,
  isMuchLonger: false,
};

describe('workTimeCardOf', () => {
  it('shows a running step as rows, the basis as the footnote and no joined text', () => {
    const card = workTimeCardOf({ time: RUNNING, cost: null, note: null });

    expect(card.facts.map((fact) => fact.label)).toEqual(['Running', 'Usually']);
    expect(card.footnote).toBe('Based on 12 similar steps.');
    expect(JSON.stringify(card)).not.toContain(' · ');
  });

  it('adds the cost row and the state the note names', () => {
    const card = workTimeCardOf({ time: RUNNING, cost: '$0.42', note: 'Longer than usual' });

    expect(card.state).toEqual({ tone: 'warning', words: 'Longer than usual' });
    expect(card.facts.map((fact) => fact.label)).toEqual(['Running', 'Usually', 'Cost']);
  });

  it('carries only the footnote for a plain time with no rows', () => {
    const card = workTimeCardOf({ time: PLAIN, cost: null, note: null });

    expect(card.facts).toEqual([]);
    expect(card.footnote).toBe('Estimated');
  });
});
