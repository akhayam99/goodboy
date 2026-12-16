// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { gAgent, gDelegation, gRootAgent, gView, AT } from '../../../auto/testing/runGraphFixtures';
import { agentEntryOf, eventEntryOf, spineOfFixture } from '../../testing/spineFixtures';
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

describe('recentRowsOf', () => {
  it('keeps the newest top-level rows and shuts every lane', () => {
    const rows = recentRowsOf({ items, limit: 3 });

    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.kind !== 'run' || row.events.length === 0)).toBe(true);
    expect(rows.every((row) => row.kind !== 'run' || !row.isOpenByDefault)).toBe(true);
  });

  it('draws the rows in the order of the spine', () => {
    const top = items.filter((item) => item.kind !== 'day').map((item) => item.id);

    expect(recentRowsOf({ items, limit: 3 }).map((row) => row.id)).toEqual(top.slice(0, 3));
  });

  it('returns nothing for a spine without rows', () => {
    expect(recentRowsOf({ items: [], limit: 3 })).toEqual([]);
  });
});
