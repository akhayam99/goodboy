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

  it('holds the v4 unit 1 rows and the 0.63.0 release gate rows in core', () => {
    const ids = LEAD_EVAL_MATRIX_ROWS.map((row) => row.id);

    expect(ids).toEqual(
      expect.arrayContaining([
        'crossing-sub',
        'crossing-handover',
        'boundary-park',
        'nearest-job',
        'tier',
        'git-cleanup',
        'deps-missing',
        'docker-off',
        'second-area',
        'drop-backend',
        'no-duplicate-work',
        'language',
        'review-asks',
        'rename',
      ]),
    );
  });
});
