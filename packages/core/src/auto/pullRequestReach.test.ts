import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS } from './level';
import {
  DEFAULT_PULL_REQUEST_FROM,
  PULL_REQUEST_FROM_VALUES,
  parsePullRequestFrom,
  pullRequestLineOf,
  pullRequestRowOf,
} from './pullRequestReach';

describe('from which level a pull request opens by itself', () => {
  it('defaults to level 3 and reads only a known value', () => {
    expect(DEFAULT_PULL_REQUEST_FROM).toBe(3);
    expect(parsePullRequestFrom({ raw: null })).toBe(3);
    expect(parsePullRequestFrom({ raw: '2' })).toBe(2);
    expect(parsePullRequestFrom({ raw: '"never"' })).toBe('never');
    expect(parsePullRequestFrom({ raw: '9' })).toBe(3);
    expect(parsePullRequestFrom({ raw: '{' })).toBe(3);
  });

  it('opens at and above the threshold and asks below it', () => {
    for (const from of PULL_REQUEST_FROM_VALUES) {
      const rows = AUTO_LEVELS.map((level) => pullRequestRowOf({ level, from, isAsked: false }));
      const expected = AUTO_LEVELS.map((level) =>
        from !== 'never' && level >= from ? 'allow' : 'ask',
      );
      expect(rows).toEqual(expected);
    }
  });

  it('opens at every level when the goal asks, even at Never, ask me', () => {
    for (const level of AUTO_LEVELS) {
      expect(pullRequestRowOf({ level, from: 'never', isAsked: true })).toBe('allow');
    }
  });

  it('says in one line whether the level opens it, from the same function', () => {
    expect(pullRequestLineOf({ level: 2, from: 3 })).toBe('Asks before it opens a pull request.');
    expect(pullRequestLineOf({ level: 3, from: 3 })).toBe('Opens a pull request by itself.');
    expect(pullRequestLineOf({ level: 5, from: 'never' })).toBe(
      'Asks before it opens a pull request.',
    );
  });
});
