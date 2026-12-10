import { describe, expect, it } from 'vitest';
import { findOutcomeText } from './findOutcomeText';

describe('findOutcomeText', () => {
  it('reads nothing before a search', () => {
    expect(findOutcomeText({ outcome: 'idle', count: 0, index: null })).toBe('');
  });

  it('reads the place and the count of a match', () => {
    expect(findOutcomeText({ outcome: 'found', count: 6, index: 1 })).toBe('2 of 6');
  });

  it('reads only the count when the page gave no place', () => {
    expect(findOutcomeText({ outcome: 'found', count: 3, index: null })).toBe('3 matches');
  });

  it('reads Found when the page gave no count at all', () => {
    expect(findOutcomeText({ outcome: 'found', count: 0, index: null })).toBe('Found');
  });

  it('says No match and names a failed search', () => {
    expect(findOutcomeText({ outcome: 'missing', count: 0, index: null })).toBe('No match');
    expect(findOutcomeText({ outcome: 'failed', count: 0, index: null })).toBe(
      "Couldn't search this page",
    );
  });
});
