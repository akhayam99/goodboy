// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { AutoDelegation } from '@goodboy/db';
import { aDelegation, aView } from '../testing/autoViewFixtures';
import { waitingPushesOf } from './waitingPushesOf';

type PushParams = {
  readonly key: string;
  readonly mode?: 'push' | 'force';
  readonly state?: 'awaiting_confirm' | 'pushed';
};

const pushed = ({
  key,
  mode = 'force',
  state = 'awaiting_confirm',
}: PushParams): AutoDelegation => ({
  ...aDelegation({
    key,
    role: 'implementer',
    state: 'settled',
    outcome: 'completed',
    settledAt: 1_000,
    result: {
      declared: { summary: 'Squashed.' },
      verified: {
        changedFiles: [],
        checks: [],
        publish: {
          mode,
          state,
          branch: `ak/${key}`,
          sha: 'abc1234',
          leaseSha: 'remote111',
          backupRef: null,
          message: null,
          isRetryable: false,
          isConfirmed: false,
          tries: 0,
          reviewerReportId: null,
          differingFiles: null,
          unseenCommits: null,
        },
      },
      cost: { usd: 0.1, basis: 'reported' },
    },
  }),
});

const cardsOf = (delegations: ReadonlyArray<AutoDelegation>) =>
  waitingPushesOf({ view: aView({ phase: 'waiting', delegations }) }).map((rows) =>
    rows.map((row) => row.branch),
  );

describe('waitingPushesOf', () => {
  it('counts two pushes that wait in one group once, as the one card they are', () => {
    expect(cardsOf([pushed({ key: 'ledger' }), pushed({ key: 'notify' })])).toEqual([
      ['ak/ledger', 'ak/notify'],
    ]);
  });

  it('keeps a push and a force push apart', () => {
    expect(cardsOf([pushed({ key: 'ledger' }), pushed({ key: 'notify', mode: 'push' })])).toEqual([
      ['ak/ledger'],
      ['ak/notify'],
    ]);
  });

  it('counts no push that was answered', () => {
    expect(
      cardsOf([pushed({ key: 'ledger' }), pushed({ key: 'notify', state: 'pushed' })]),
    ).toEqual([['ak/ledger']]);
  });
});
