// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type Agent, type MountId } from '@goodboy/types';
import { gAgent, gDelegation, gRootAgent, gView, AT } from '../../auto/testing/runGraphFixtures';
import { sessionSpineOf } from './sessionSpineOf';
import type { SpineItem, SpineRun } from './sessionSpineTypes';
import { spineViewOf } from './spineViewOf';
import {
  SPINE_NOW,
  agentEntryOf,
  eventEntryOf,
  runsOf,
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

const firstRun = ({ items }: { readonly items: ReadonlyArray<SpineItem> }): SpineRun => {
  const [run] = runsOf({ items });
  if (run === undefined) {
    throw new Error('no run');
  }
  return run;
};

describe('spineViewOf', () => {
  it('searches the same sentences the spine draws and opens the run that holds the hit', () => {
    const shown = viewOf({ items: mixedItems(), query: 'changed 1 file' });
    const run = firstRun({ items: shown.items });
    expect(shown.forcedOpenIds).toContain(run.id);
    expect(run.events.length).toBeGreaterThan(0);
    expect(run.events.every((event) => event.text.includes('changed 1 file'))).toBe(true);
  });

  it('opens the run and the request for a hit inside a folded request', () => {
    const long = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1_000 }),
        gDelegation({ key: 'b', at: AT + 1_200_000 }),
      ],
      messageTimes: [AT, AT + 600_000],
    });
    const items = spineOfFixture({
      entries: [leadEntry],
      views: [long],
      agents: [gRootAgent(), gAgent({ key: 'a' }), gAgent({ key: 'b' })],
    });
    const folded = firstRun({ items });
    expect(folded.events.some((event) => event.fold !== null)).toBe(true);
    const shown = viewOf({ items, query: 'duplicate credit' });
    const run = firstRun({ items: shown.items });
    expect(shown.forcedOpenIds).toContain(run.id);
    expect(run.events.some((event) => event.requestIndex === 1 && event.fold === null)).toBe(true);
    expect(run.events.every((event) => event.fold === null)).toBe(true);
  });

  it('hides a fact that does not match the search', () => {
    const items = spineOfFixture({
      entries: [
        eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 311 } }),
        eventEntryOf({ id: 'pr2', kind: 'pr_merged', atMs: AT + 1_000, payload: { number: 400 } }),
      ],
    });
    const shown = viewOf({ items, query: '#400' });
    const facts = shown.items.filter((item) => item.kind === 'fact');
    expect(facts).toHaveLength(1);
  });

  it('hides a run whose agents all sit in other projects', () => {
    const shown = viewOf({ items: mixedItems(), mountIds: new Set(['mount-elsewhere']) });
    expect(shown.items).toEqual([]);
  });

  it('shows only the matching events of a run that mixes projects', () => {
    const all = firstRun({ items: mixedItems() });
    const shown = viewOf({ items: mixedItems(), mountIds: new Set([MOUNT_A]) });
    const run = firstRun({ items: shown.items });
    expect(run.events.length).toBeLessThan(all.events.length);
    expect(run.events.every((event) => event.mountIds.includes(MOUNT_A))).toBe(true);
    expect(run.events.some((event) => event.subjectAgentId === 'agent-b')).toBe(false);
  });

  it('hides a fact that belongs to no selected project', () => {
    const items = spineOfFixture({
      entries: [eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 1 } })],
    });
    expect(viewOf({ items, mountIds: new Set([MOUNT_A]) }).items).toEqual([]);
  });

  it('focuses one agent: only its events, no facts, no day rules, runs forced open', () => {
    const entries = [
      leadEntry,
      eventEntryOf({ id: 'pr', kind: 'pr_merged', atMs: AT, payload: { number: 311 } }),
    ];
    const items = spineOfFixture({ entries, views: [mixedView], agents: mixedAgents });
    const shown = viewOf({ items, focusAgentId: 'agent-a' });
    expect(shown.items.every((item) => item.kind === 'run')).toBe(true);
    const run = firstRun({ items: shown.items });
    expect(shown.forcedOpenIds).toContain(run.id);
    expect(run.events.length).toBeGreaterThan(0);
    expect(run.events.every((event) => event.agentIds.includes('agent-a'))).toBe(true);
  });

  it('shows the Today, now rule on the first day when nothing is filtered', () => {
    const shown = viewOf({ items: mixedItems() });
    expect(shown.items[0]).toMatchObject({ kind: 'day', label: 'Today, now' });
  });

  it('keeps the same items when sessionSpineOf is rebuilt with the same input', () => {
    const first = sessionSpineOf({
      entries: [leadEntry],
      autoViews: [mixedView],
      agents: mixedAgents,
      turnByAgentId: new Map(),
      openQuestions: [],
      spendByAgentId: new Map(),
      resolveFactsByAgentId: new Map(),
      jobFactsByAgentId: new Map(),
      autoFactsByAgentId: new Map(),
      endedAgentIds: new Set(),
      unreadAgentIds: new Set(),
      mounts: [],
      now: SPINE_NOW,
    });
    expect(JSON.stringify(first)).toBe(JSON.stringify(mixedItems()));
  });
});
