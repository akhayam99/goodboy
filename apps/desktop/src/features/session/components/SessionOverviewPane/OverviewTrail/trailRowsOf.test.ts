// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  gAgent,
  gDelegation,
  gRootAgent,
  gView,
  AT,
} from '../../../../auto/testing/runGraphFixtures';
import { agentEntryOf, eventEntryOf, spineOfFixture } from '../../../testing/spineFixtures';
import type { SpineItem, SpineRun } from '../../../timeline/sessionSpineTypes';
import { spineEventOf } from '../../../timeline/spine/spineEventOf';
import { trailRowsOf } from './trailRowsOf';

const DAY_MS = 86_400_000;

const items = spineOfFixture({
  entries: [
    agentEntryOf({ agent: gRootAgent(), kind: 'auto' }),
    eventEntryOf({ id: 'ledger-core', kind: 'pr_created', atMs: AT + 5_000 }),
    eventEntryOf({ id: 'payments-api', kind: 'pr_merged', atMs: AT + 6_000 }),
    eventEntryOf({ id: 'notify-relay', kind: 'worktree_created', atMs: AT + 7_000 }),
  ],
  views: [gView({ delegations: [gDelegation({ key: 'a', at: AT + 1_000 })], messageTimes: [AT] })],
  agents: [gRootAgent(), gAgent({ key: 'a' })],
});

const BASE = { limit: 8, now: AT + 60_000, isWorkTold: true, isAskTold: true };

type RunParams = Partial<
  Pick<SpineRun, 'state' | 'stateWord' | 'runKind' | 'events' | 'atMs' | 'title' | 'meta'>
>;

const runIn = (patch: RunParams): SpineItem => {
  const run = items.find((item): item is SpineRun => item.kind === 'run');
  if (run === undefined) {
    throw new Error('the fixture holds no run');
  }
  return { ...run, ...patch };
};

const REPORT = spineEventOf({
  id: 'report',
  atMs: AT + 2_000,
  parts: [{ kind: 'text', text: 'Report created: Credit once' }],
  result: 'report',
});

const CHATTER = spineEventOf({
  id: 'said-ok',
  atMs: AT + 3_000,
  parts: [{ kind: 'text', text: 'said ok' }],
});

const REFUSED = spineEventOf({
  id: 'refused',
  atMs: AT + 4_000,
  parts: [{ kind: 'text', text: 'was refused: same brief twice' }],
  result: 'refused',
});

const FOLD = {
  runId: 'run',
  requestIndex: 0,
  agentCount: 1,
  failedCount: 0,
  reportCount: 1,
};

describe('trailRowsOf', () => {
  it('heads each day once and keeps the newest first', () => {
    const rows = trailRowsOf({
      ...BASE,
      now: AT + DAY_MS,
      items: [
        ...items.filter((item) => item.kind === 'fact'),
        runIn({ state: 'done', stateWord: 'Done', events: [], atMs: AT + DAY_MS }),
      ],
    });

    expect(rows.map((row) => row.kind)).toEqual(['day', 'run', 'day', 'fact', 'fact']);
    expect(rows.flatMap((row) => (row.kind === 'day' ? [row.label] : []))).toEqual([
      'Today',
      'Yesterday',
    ]);
  });

  it('marks a pull request in the colour of its state and drops the folder noise', () => {
    const facts = trailRowsOf({ ...BASE, items }).flatMap((row) =>
      row.kind === 'fact' && row.entry?.kind === 'event'
        ? [[row.entry.event.kind, row.mark.tone]]
        : [],
    );

    expect(facts).toEqual([
      ['pr_merged', 'merged'],
      ['pr_created', 'success'],
    ]);
  });

  it('stops at the limit without counting the day heads', () => {
    const rows = trailRowsOf({ ...BASE, limit: 1, items });

    expect(rows.map((row) => row.kind)).toEqual(['day', 'fact']);
  });

  it.each([
    { state: 'running', stateWord: 'Running' },
    { state: 'needsYou', stateWord: 'Needs you' },
    { state: 'needsApproval', stateWord: 'Needs approval' },
  ] as const)(
    'leaves out the head of a run that is $state, told above, and keeps what it made',
    (patch) => {
      const told = [runIn({ ...patch, events: [REPORT, CHATTER] })];
      const untold = { ...BASE, isWorkTold: false, isAskTold: false };

      expect(
        trailRowsOf({ ...BASE, items: told })
          .map((row) => row.id)
          .slice(1),
      ).toEqual(['report']);
      expect(trailRowsOf({ ...untold, items: told }).map((row) => row.kind)).toContain('run');
    },
  );

  it('opens the requests a Lead folded away and shows what each one made', () => {
    const fold = spineEventOf({
      id: 'fold',
      atMs: AT + 2_000,
      parts: [{ kind: 'text', text: 'Request 1' }],
      fold: { ...FOLD, hidden: [REPORT, CHATTER, REFUSED] },
    });
    const rows = trailRowsOf({
      ...BASE,
      items: [runIn({ state: 'done', stateWord: 'Done', runKind: 'lead', events: [fold] })],
    });

    expect(rows.flatMap((row) => (row.kind === 'fact' ? [[row.text, row.mark.tone]] : []))).toEqual(
      [
        ['Was refused: same brief twice', 'danger'],
        ['Report created: Credit once', 'neutral'],
      ],
    );
  });

  it('puts what a single agent made on its own row', () => {
    const rows = trailRowsOf({
      ...BASE,
      items: [runIn({ state: 'failed', stateWord: 'Failed', runKind: 'agent', events: [REPORT] })],
    });

    expect(rows.slice(1)).toEqual([
      expect.objectContaining({
        kind: 'run',
        stateWord: 'Failed',
        outcome: 'Report created: Credit once',
      }),
    ]);
  });

  it.each([
    ['Tester', true],
    ['Tester 2', true],
    ['Tester setup', false],
    ['Cover the retry states', false],
  ])('knows whether the title %s only says the role', (title, isRoleTitle) => {
    const rows = trailRowsOf({
      ...BASE,
      items: [runIn({ state: 'done', stateWord: 'Done', events: [], title, meta: ['Tester'] })],
    });

    expect(rows.at(-1)).toMatchObject({ kind: 'run', isRoleTitle });
  });

  it('returns nothing for a session without history', () => {
    expect(trailRowsOf({ ...BASE, items: [] })).toEqual([]);
  });
});
