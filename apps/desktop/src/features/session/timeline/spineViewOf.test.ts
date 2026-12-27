// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type Agent, type MountId } from '@goodboy/types';
import { gAgent, gDelegation, gRootAgent, gView, AT } from '../../auto/testing/runGraphFixtures';
import type { SpineItem } from './sessionSpineTypes';
import { spineViewOf } from './spineViewOf';
import {
  SPINE_NOW,
  agentEntryOf,
  eventEntryOf,
  questionEntryOf,
  requestsOf,
  spineOfFixture,
} from '../testing/spineFixtures';

const MOUNT_A = brandId<MountId>({ value: 'mount-payments-api' });
const MOUNT_B = brandId<MountId>({ value: 'mount-notify-relay' });

const inMount = ({
  agent,
  mountId,
}: {
  readonly agent: Agent;
  readonly mountId: MountId;
}): Agent => ({
  ...agent,
  mountId,
});

const NO_MOUNTS: ReadonlySet<string> = new Set();

const changedResult = {
  outcome: 'completed',
  verified: {
    changedFiles: [{ path: 'src/postCredit.ts', ownership: 'attempt' }],
    changedTotals: { files: 1, added: 38, removed: 12 },
    publish: { state: 'pushed', mode: 'push', tries: 1 },
  },
};

const mixedView = gView({
  delegations: [
    gDelegation({ key: 'a', at: AT + 1_000, result: changedResult }),
    gDelegation({ key: 'b', at: AT + 2_000, result: changedResult }),
  ],
  messageTimes: [AT],
});

const mixedAgents = [
  inMount({ agent: gRootAgent(), mountId: MOUNT_A }),
  inMount({ agent: gAgent({ key: 'a' }), mountId: MOUNT_A }),
  inMount({ agent: gAgent({ key: 'b' }), mountId: MOUNT_B }),
];

const leadEntry = agentEntryOf({ agent: gRootAgent(), kind: 'auto' });

const mixedItems = (): ReadonlyArray<SpineItem> =>
  spineOfFixture({ entries: [leadEntry], views: [mixedView], agents: mixedAgents });

const viewOf = ({
  items,
  query = '',
  mountIds = NO_MOUNTS,
  focusAgentId = null,
}: {
  readonly items: ReadonlyArray<SpineItem>;
  readonly query?: string;
  readonly mountIds?: ReadonlySet<string>;
  readonly focusAgentId?: string | null;
}) => spineViewOf({ items, query, mountIds, focusAgentId, now: SPINE_NOW });

describe('spineViewOf', () => {
  it.each(['duplicate credit', 'implementer 2', 'postcredit'])(
    'finds a request by its words or by an agent, and opens it: %s',
    (query) => {
      const items = mixedItems();
      const shown = viewOf({ items, query });
      const requests = requestsOf({ items: shown.items });
      if (query === 'postcredit') {
        expect(requests).toEqual([]);
        return;
      }
      expect(requests.length).toBeGreaterThan(0);
      expect(shown.forcedOpenIds).toEqual(requests.map(({ id }) => id));
    },
  );

  it('opens nothing by itself while nothing is searched', () => {
    expect(viewOf({ items: mixedItems() }).forcedOpenIds).toEqual([]);
  });

  it('hides a fact that does not match the search', () => {
    const items = spineOfFixture({
      entries: [
        eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 311 } }),
        eventEntryOf({ id: 'pr2', kind: 'pr_merged', atMs: AT + 1_000, payload: { number: 400 } }),
      ],
    });
    const shown = viewOf({ items, query: '#400' });
    expect(shown.items.filter((item) => item.kind === 'fact')).toHaveLength(1);
  });

  it('hides a request whose agents all sit in other projects', () => {
    const shown = viewOf({ items: mixedItems(), mountIds: new Set(['mount-elsewhere']) });
    expect(shown.items).toEqual([]);
    const own = viewOf({ items: mixedItems(), mountIds: new Set([MOUNT_B]) });
    expect(requestsOf({ items: own.items }).length).toBeGreaterThan(0);
  });

  it('hides a fact that belongs to no selected project', () => {
    const items = spineOfFixture({
      entries: [eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 1 } })],
    });
    expect(viewOf({ items, mountIds: new Set([MOUNT_A]) }).items).toEqual([]);
  });

  it('focuses one agent: only what it worked on, opened, and no facts', () => {
    const entries = [
      leadEntry,
      eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 311 } }),
    ];
    const items = spineOfFixture({ entries, views: [mixedView], agents: mixedAgents });
    const shown = viewOf({ items, focusAgentId: 'agent-a' });
    const requests = requestsOf({ items: shown.items });
    expect(shown.items.some((item) => item.kind === 'fact')).toBe(false);
    expect(requests).toHaveLength(1);
    expect(shown.forcedOpenIds).toEqual(requests.map(({ id }) => id));
  });

  it('shows the Today, now rule on the first day when nothing is filtered', () => {
    const shown = viewOf({ items: mixedItems() });
    expect(shown.items[0]).toMatchObject({ kind: 'day', label: 'Today, now' });
  });

  it('finds a request by what you answered', () => {
    const items = spineOfFixture({
      entries: [
        leadEntry,
        questionEntryOf({
          id: 'q-done',
          atMs: AT + 4_000,
          status: 'answered',
          text: 'Which branch?',
          answer: 'The release branch',
          laneRootId: leadEntry.id,
        }),
      ],
      views: [mixedView],
      agents: mixedAgents,
    });

    expect(requestsOf({ items: viewOf({ items, query: 'release branch' }).items })).toHaveLength(1);
    expect(viewOf({ items, query: 'another branch' }).items).toEqual([]);
  });
});
