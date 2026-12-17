import { describe, expect, it } from 'vitest';
import { leadEvalStatusOf } from './leadEvalExpectedFailure';

describe('the expected failure tag of a Lead eval row', () => {
  it('passes an untagged row with no failure and fails one with a failure', () => {
    expect(leadEvalStatusOf({ tag: undefined, failures: [] })).toBe('pass');
    expect(leadEvalStatusOf({ tag: undefined, failures: ['a refusal'] })).toBe('fail');
  });

  it('counts a tagged row that fails as expected', () => {
    expect(leadEvalStatusOf({ tag: 'v3-u2', failures: ['provider_unproven'] })).toBe(
      'expected-fail',
    );
  });

  it('flags a tagged row that passes so its unit removes the tag', () => {
    expect(leadEvalStatusOf({ tag: 'v3-u2', failures: [] })).toBe('unexpected-pass');
  });
});
