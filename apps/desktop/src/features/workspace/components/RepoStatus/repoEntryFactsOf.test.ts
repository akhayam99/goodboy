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
        {
          project: { name: 'ledger-core' },
          report: reportOf({ state: 'behind', behind: 3 }),
          pull: undefined,
        },
        {
          project: { name: 'payments-api' },
          report: reportOf({ state: 'diverged', behind: 2 }),
          pull: undefined,
        },
        {
          project: { name: 'notify-relay' },
          report: reportOf({ state: 'up-to-date' }),
          pull: undefined,
        },
        {
          project: { name: 'acme-infra' },
          report: reportOf({ state: 'fetch-failed' }),
          pull: undefined,
        },
      ],
    });

    expect(facts.behindCount).toBe(2);
    expect(facts.name).toBe('2 repositories behind');
  });

  it('says the singular for one project', () => {
    const facts = repoEntryFactsOf({
      entries: [
        {
          project: { name: 'ledger-core' },
          report: reportOf({ state: 'behind', behind: 1 }),
          pull: undefined,
        },
      ],
    });

    expect(facts.name).toBe('1 repository behind');
    expect(facts.sentence).toBe('1 repository behind: ledger-core');
  });

  it('counts nothing before any report arrived', () => {
    const facts = repoEntryFactsOf({
      entries: [{ project: { name: 'ledger-core' }, report: undefined, pull: undefined }],
    });

    expect(facts.behindCount).toBe(0);
  });

  it('keeps a project whose pull stopped offline in the count, and one that was never behind out', () => {
    const refused = {
      kind: 'refused',
      reason: 'offline',
      gitWords: null,
      isPassing: true,
    } as const;
    const facts = repoEntryFactsOf({
      entries: [
        {
          project: { name: 'ledger-core' },
          report: reportOf({ state: 'fetch-failed' }),
          pull: { ...refused, behind: 3 },
        },
        {
          project: { name: 'payments-api' },
          report: reportOf({ state: 'fetch-failed' }),
          pull: { ...refused, behind: 0 },
        },
      ],
    });

    expect(facts.sentence).toBe('1 repository behind: ledger-core');
  });

  it('names three repositories and counts the rest', () => {
    const facts = repoEntryFactsOf({
      entries: ['ledger-core', 'payments-api', 'notify-relay', 'acme-infra', 'cascadia-web'].map(
        (name) => ({
          project: { name },
          report: reportOf({ state: 'behind', behind: 1 }),
          pull: undefined,
        }),
      ),
    });

    expect(facts.sentence).toBe(
      '5 repositories behind: ledger-core, payments-api, notify-relay and 2 more',
    );
  });
});
