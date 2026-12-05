import { describe, expect, it } from 'vitest';
import { baselineUpdateRefusalOf } from './baselineUpdateRefusalOf';

describe('the baseline update flag in CI', () => {
  it('is refused when CI is set', () => {
    expect(baselineUpdateRefusalOf({ env: { CI: 'true', GOODBOY_UPDATE_BASELINE: '1' } })).toMatch(
      /refused when CI is set/,
    );
  });

  it('is allowed on a developer machine', () => {
    expect(baselineUpdateRefusalOf({ env: { GOODBOY_UPDATE_BASELINE: '1' } })).toBeNull();
    expect(
      baselineUpdateRefusalOf({ env: { CI: 'false', GOODBOY_UPDATE_BASELINE: '1' } }),
    ).toBeNull();
  });

  it('never blocks a plain CI run', () => {
    expect(baselineUpdateRefusalOf({ env: { CI: 'true' } })).toBeNull();
  });
});
