import { describe, expect, it } from 'vitest';
import { endedTitleOf } from './endedTitleOf';

const base = {
  label: 'GitLab',
  noun: 'token',
  status: 'refused',
  nowMs: new Date(2026, 11, 25, 9).getTime(),
} as const;

describe('endedTitleOf', () => {
  it('says the day a token ended', () => {
    expect(endedTitleOf({ ...base, endsAt: '2026-12-24' })).toBe(
      'Your GitLab token ended yesterday, Dec 24, 2026',
    );
    expect(endedTitleOf({ ...base, endsAt: '2026-12-01' })).toBe(
      'Your GitLab token ended on Dec 1, 2026',
    );
  });

  it('never says a token ended when it was removed before its day', () => {
    expect(endedTitleOf({ ...base, endsAt: '2027-12-12' })).toBe(
      'GitLab no longer takes your token',
    );
    expect(endedTitleOf({ ...base, endsAt: null })).toBe('GitLab no longer takes your token');
  });

  it('says nothing about a token that works', () => {
    expect(endedTitleOf({ ...base, status: 'works', endsAt: null })).toBeNull();
  });
});
