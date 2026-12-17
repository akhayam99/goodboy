import { afterAll, describe, expect, it } from 'vitest';
import { leadEvalStatusOf } from './leadEvalExpectedFailure';
import { LEAD_EVAL_MATRIX_ROWS } from './leadEvalMatrixRows';
import { leadEvalMetricsLineOf, type LeadEvalMetricsEntry } from './leadEvalMetricsLineOf';

const entries: LeadEvalMetricsEntry[] = [];

afterAll(() => {
  console.info(leadEvalMetricsLineOf({ entries }));
});

describe('the Lead eval matrix, a baseline that fails until the v3 units land', () => {
  it.each(LEAD_EVAL_MATRIX_ROWS)('$id: $title', (row) => {
    const result = row.run();
    const status = leadEvalStatusOf({ tag: row.expectedToFailUntil, failures: result.failures });
    entries.push({ id: row.id, status, metrics: result.metrics });

    expect(
      status === 'pass' || status === 'expected-fail',
      status === 'unexpected-pass'
        ? `${row.id} passes now: remove its expectedToFailUntil ${row.expectedToFailUntil}`
        : `${row.id} fails: ${result.failures.join('; ')}`,
    ).toBe(true);
  });

  it('keeps one row per matrix scenario, with a tag only on a row that fails today', () => {
    const ids = LEAD_EVAL_MATRIX_ROWS.map((row) => row.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        'coupled-job',
        'start-now',
        'continue-extra-fields',
        'child-sub-agent',
      ]),
    );
    expect(ids.filter((id) => id.startsWith('level-'))).toHaveLength(5);
    expect(ids).toEqual(expect.arrayContaining(['two-refusals']));
  });
});
