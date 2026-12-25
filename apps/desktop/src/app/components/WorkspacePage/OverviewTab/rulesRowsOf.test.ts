// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { rulesRowsOf } from './rulesRowsOf';

describe('rulesRowsOf', () => {
  it('reads the four rows from the settings', () => {
    expect(
      rulesRowsOf({
        level: 3,
        pullRequestFrom: 3,
        merging: 'goal',
        spendLimitUsd: 5,
      }),
    ).toEqual([
      { label: 'Level', value: '3 · Works on its own' },
      { label: 'Pull requests', value: 'Opens them by itself from level 3' },
      { label: 'Merging', value: 'When the goal or the workflow says so' },
      { label: 'Limit', value: '$5.00 for each new run, then pauses' },
    ]);
  });

  it('says so when the Lead asks first and no limit is set', () => {
    const rows = rulesRowsOf({
      level: 1,
      pullRequestFrom: 'never',
      merging: 'never',
      spendLimitUsd: null,
    });
    expect(rows[1]?.value).toBe('Asks you first');
    expect(rows[2]?.value).toBe('Never merge');
    expect(rows[3]?.value).toBe('No limit for each new run');
  });
});
