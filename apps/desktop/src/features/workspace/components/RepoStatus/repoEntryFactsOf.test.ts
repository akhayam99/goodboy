import { describe, expect, it } from 'vitest';
import type { BaseDivergence } from '@goodboy/types';
import { repoEntryFactsOf } from './repoEntryFactsOf';

type ReportParams = {
  readonly state: BaseDivergence['state'];
  readonly behind?: number;
};

const reportOf = ({ state, behind = 0 }: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
});

describe('repoEntryFactsOf', () => {
  it('counts the projects that are behind or diverged, one each', () => {
    const facts = repoEntryFactsOf({
      entries: [
        { report: reportOf({ state: 'behind', behind: 3 }) },
        { report: reportOf({ state: 'diverged', behind: 2 }) },
        { report: reportOf({ state: 'up-to-date' }) },
        { report: reportOf({ state: 'fetch-failed' }) },
      ],
    });

    expect(facts.behindCount).toBe(2);
    expect(facts.name).toBe('2 projects are behind');
  });

  it('says the singular for one project', () => {
    const facts = repoEntryFactsOf({
      entries: [{ report: reportOf({ state: 'behind', behind: 1 }) }],
    });

    expect(facts.name).toBe('1 project is behind');
  });

  it('counts nothing before any report arrived', () => {
    const facts = repoEntryFactsOf({ entries: [{ report: undefined }] });

    expect(facts.behindCount).toBe(0);
  });
});
