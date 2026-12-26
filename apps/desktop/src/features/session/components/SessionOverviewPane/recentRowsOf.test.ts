// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { gAgent, gDelegation, gRootAgent, gView, AT } from '../../../auto/testing/runGraphFixtures';
import { agentEntryOf, eventEntryOf, spineOfFixture } from '../../testing/spineFixtures';
import type { SpineItem, SpineRun } from '../../timeline/sessionSpineTypes';
import { recentRowsOf } from './recentRowsOf';

const view = gView({
  delegations: [gDelegation({ key: 'a', at: AT + 1_000 })],
  messageTimes: [AT],
});

const items = spineOfFixture({
  entries: [
    agentEntryOf({ agent: gRootAgent(), kind: 'auto' }),
    eventEntryOf({ id: 'ledger-core', kind: 'pr_created', atMs: AT + 5_000 }),
    eventEntryOf({ id: 'payments-api', kind: 'pr_created', atMs: AT + 6_000 }),
    eventEntryOf({ id: 'notify-relay', kind: 'pr_created', atMs: AT + 7_000 }),
  ],
  views: [view],
  agents: [gRootAgent(), gAgent({ key: 'a' })],
});

const TOLD = { isWorkTold: true, isAskTold: true };

type RunParams = {
  readonly state: SpineRun['state'];
  readonly stateWord: string;
};

const runIn = ({ state, stateWord }: RunParams): SpineItem => {
  const run = items.find((item): item is SpineRun => item.kind === 'run');
  if (run === undefined) {
    throw new Error('the fixture holds no run');
  }
  return { ...run, state, stateWord };
};

describe('recentRowsOf', () => {
  it('keeps the newest rows in the order of the spine, no day head', () => {
    const facts = items.flatMap((item) => (item.kind === 'fact' ? [item.id] : []));

    expect(recentRowsOf({ items, limit: 3, ...TOLD }).map((row) => row.id)).toEqual(
      facts.slice(0, 3),
    );
  });

  it.each([
    { state: 'running', stateWord: 'Running' },
    { state: 'needsYou', stateWord: 'Needs you' },
    { state: 'needsApproval', stateWord: 'Needs approval' },
  ] as const)('leaves out a run that is $state, which the page tells above', (params) => {
    expect(recentRowsOf({ items: [runIn(params)], limit: 3, ...TOLD })).toEqual([]);
  });

  it('keeps a run the page tells nowhere above, and one that has not started', () => {
    const untold = { limit: 3, isWorkTold: false, isAskTold: false };

    expect(
      recentRowsOf({ items: [runIn({ state: 'running', stateWord: 'Running' })], ...untold }),
    ).toHaveLength(1);
    expect(
      recentRowsOf({ items: [runIn({ state: 'needsYou', stateWord: 'Needs you' })], ...untold }),
    ).toHaveLength(1);
    expect(
      recentRowsOf({
        items: [runIn({ state: 'queued', stateWord: 'Queued' })],
        limit: 3,
        ...TOLD,
      }),
    ).toHaveLength(1);
  });

  it('says how a run ended', () => {
    const [done] = recentRowsOf({
      items: [runIn({ state: 'done', stateWord: 'Done' })],
      limit: 1,
      ...TOLD,
    });
    const [failed] = recentRowsOf({
      items: [runIn({ state: 'failed', stateWord: 'Failed' })],
      limit: 1,
      ...TOLD,
    });

    expect(done?.text).toMatch(/, done$/);
    expect(failed?.text).toMatch(/, failed$/);
  });

  it('returns nothing for a spine without rows', () => {
    expect(recentRowsOf({ items: [], limit: 3, ...TOLD })).toEqual([]);
  });
});
