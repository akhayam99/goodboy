// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type ProviderRunId, type TurnState } from '@goodboy/types';
import { AT, gAgent, gDelegation, gRootAgent, gView } from '../../auto/testing/runGraphFixtures';
import { aPlanRow } from '../../auto/testing/autoViewFixtures';
import { aPlan } from '../../../test/planFixtures';
import { spinePageOf } from '../central/log/spinePageOf';
import { LOG_PAGE_ROWS } from '../central/log/logPageOf';
import { renderedUpToOf } from '../central/log/renderedUpToOf';
import { trailRowsOf } from '../components/SessionOverviewPane/OverviewTrail/trailRowsOf';
import {
  SPINE_NOW,
  agentEntryOf,
  eventEntryOf,
  isoOf,
  questionEntryOf,
  requestsOf,
  spineOfFixture,
} from '../testing/spineFixtures';
import { sessionSpineOf } from './sessionSpineOf';
import { spineViewOf } from './spineViewOf';

const LEAD = agentEntryOf({ agent: gRootAgent(), kind: 'auto' });
const DAY = 86_400_000;
const URL = 'https://github.com/harborline/payments-api/pull/311';
const TRAIL = { limit: 8, now: SPINE_NOW, isWorkTold: true, isAskTold: true };
const ALL = { query: '', mountIds: new Set<string>(), focusAgentId: null, now: SPINE_NOW };

const opened = gView({
  delegations: [
    gDelegation({
      key: 'a',
      at: AT + 1_000,
      result: { outcome: 'completed', verified: { pullRequest: { url: URL } } },
    }),
  ],
});
const agents = [gRootAgent(), gAgent({ key: 'a' })];
const merged = eventEntryOf({
  id: 'merge',
  kind: 'pr_merged',
  atMs: AT + 3 * DAY,
  payload: { url: URL, number: 311, title: 'Fix duplicate credit' },
});
const knownMerged = [
  { url: URL, number: 311, label: '#311', state: 'merged', mountId: null },
] as const;
type NotesParams = {
  readonly count: number;
  readonly from: number;
};

const notesOf = ({ count, from }: NotesParams) =>
  Array.from({ length: count }, (_, index) =>
    eventEntryOf({
      id: `branch-${index}`,
      kind: 'branch_created',
      atMs: from + index * 60_000,
      payload: { branch: `hl/part-${index}` },
    }),
  );

describe('what happened to a pull request of a request', () => {
  it('a merge three days later is on the Overview, not only on the old request', () => {
    const items = spineOfFixture({
      entries: [LEAD, merged, ...notesOf({ count: 8, from: AT + DAY })],
      views: [opened],
      agents,
      known: knownMerged,
    });
    const rows = trailRowsOf({ ...TRAIL, items });
    expect(JSON.stringify(rows.map((row) => ('text' in row ? row.text : '')))).toContain('311');
  });

  it('the page still says it was merged when the state of the pull request is not known', () => {
    const items = spineOfFixture({ entries: [LEAD, merged], views: [opened], agents });
    const state = requestsOf({ items }).at(-1)?.work.results.requests[0]?.state;
    const facts = items.filter((item) => item.kind === 'fact');
    expect({ state, facts: facts.length }).not.toEqual({ state: null, facts: 0 });
  });

  it('a search for merged finds it', () => {
    const items = spineOfFixture({
      entries: [LEAD, merged],
      views: [opened],
      agents,
      known: knownMerged,
    });
    expect(spineViewOf({ ...ALL, items, query: 'merged' }).items).not.toEqual([]);
  });
});

describe('what a request made', () => {
  it('a push by an agent of a Lead is somewhere on the Overview', () => {
    const pushed = eventEntryOf({
      id: 'push',
      kind: 'history_pushed',
      atMs: AT + 5_000,
      payload: { agentId: 'agent-a', branch: 'hl/fix' },
    });
    const items = spineOfFixture({
      entries: [LEAD, pushed],
      views: [gView({ delegations: [gDelegation({ key: 'a', at: AT + 1_000 })] })],
      agents,
    });
    expect(requestsOf({ items }).flatMap(({ extras }) => extras)).toHaveLength(1);
    const told = trailRowsOf({ ...TRAIL, items }).flatMap((row) =>
      row.kind === 'request' ? row.results.map(({ text }) => text) : [],
    );
    expect(told).toEqual([expect.stringMatching(/push/i)]);
  });
});

describe('what a request made, plans', () => {
  it('a plan that an agent wrote is said on the Overview, on the entry or in the list', () => {
    const plan = aPlanRow({ title: 'Retry-safe credit retries' });
    const view = {
      ...gView({
        delegations: [gDelegation({ key: 'planner', role: 'planner', at: AT + 1_000 })],
      }),
      artifacts: [plan],
    };
    const planner = gAgent({ key: 'planner', kind: 'planner' });
    const items = spineOfFixture({
      entries: [
        LEAD,
        {
          kind: 'plan',
          id: 'plan:artifact-plan',
          at: isoOf({ atMs: AT + 2_000 }),
          plan: aPlan({ id: plan.artifact.artifactId, title: plan.title }),
          launchEntryId: LEAD.id,
        },
      ],
      views: [view],
      agents: [gRootAgent(), planner],
    });
    const [request] = requestsOf({ items });
    const said = [
      request?.text ?? '',
      ...items.map((item) => ('text' in item ? item.text : '')),
      JSON.stringify(request?.work.results),
    ].join(' ');
    expect(said).toContain('Retry-safe credit retries');
    expect(request?.extras).toEqual([]);
    expect(
      trailRowsOf({ ...TRAIL, isWorkTold: false, items }).flatMap((row) =>
        row.kind === 'request' ? row.results.map(({ text }) => text) : [],
      ),
    ).toEqual(['Retry-safe credit retries']);
  });
});

describe('what waits for you', () => {
  const asksAt = AT + 1_000;
  const waiting = ({ query = '' }: { readonly query?: string } = {}) => {
    const blocked: TurnState = {
      kind: 'blocked',
      runId: brandId<ProviderRunId>({ value: 'run-a' }),
      blockedAt: isoOf({ atMs: AT + 5 * DAY }),
    };
    const items = sessionSpineOf({
      entries: [LEAD, ...notesOf({ count: LOG_PAGE_ROWS, from: AT + DAY })],
      autoViews: [
        gView({
          delegations: [gDelegation({ key: 'a', at: asksAt, state: 'running', outcome: null })],
        }),
      ],
      agents: [gRootAgent(), gAgent({ key: 'a', status: 'running' })],
      turnByAgentId: new Map([['agent-a', blocked]]),
      openQuestions: [],
      spendByAgentId: new Map(),
      resolveFactsByAgentId: new Map(),
      jobFactsByAgentId: new Map(),
      autoFactsByAgentId: new Map(),
      endedAgentIds: new Set(),
      unreadAgentIds: new Set(),
      mounts: [],
      speechByLeadId: new Map(),
      known: [],
      now: SPINE_NOW,
    });
    return spineViewOf({ ...ALL, items, query }).items;
  };

  it('a request asked days ago that waits for a permission now is on the first page', () => {
    const items = waiting();
    expect(requestsOf({ items }).map(({ work }) => work.state)).toEqual(['needsYou']);
    expect(requestsOf({ items: spinePageOf({ items, limit: LOG_PAGE_ROWS }).items })).toHaveLength(
      1,
    );
  });

  it('is found by a search for needs you', () => {
    expect(requestsOf({ items: waiting({ query: 'needs you' }) })).toHaveLength(1);
  });
});

describe('the dot and Mark as read', () => {
  it('Mark as read under a search leaves unread what the search hides', () => {
    const early = gAgent({ key: 'a' });
    const late = gAgent({ key: 'b' });
    const agentA = { ...early, lastFinishedAt: isoOf({ atMs: AT + 10_000 }) };
    const agentB = { ...late, lastFinishedAt: isoOf({ atMs: AT + 900_000 }) };
    const view = {
      ...gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1_000 }),
          gDelegation({ key: 'b', role: 'tester', at: AT + 700_000 }),
        ],
        messageTimes: [AT + 600_000],
      }),
      rootAsk: 'Fix the ledger export',
    };
    const items = spineOfFixture({
      entries: [
        agentEntryOf({
          agent: gRootAgent(),
          kind: 'auto',
          children: [agentEntryOf({ agent: agentA }), agentEntryOf({ agent: agentB })],
        }),
      ],
      views: [view],
      agents: [gRootAgent(), agentA, agentB],
      unread: ['agent-a', 'agent-b'],
    });
    const kept = spineViewOf({ ...ALL, items, query: 'ledger export' }).items;
    expect(requestsOf({ items: kept }).map(({ work }) => work.index)).toEqual([0]);
    expect(renderedUpToOf({ items: kept })).toBe(isoOf({ atMs: AT + 10_000 }));
  });
});

describe('a request with no words of its own', () => {
  it('has the same title on both', () => {
    const items = spineOfFixture({
      entries: [LEAD],
      views: [{ ...opened, rootAsk: null }],
      agents,
    });
    const [, row] = trailRowsOf({ ...TRAIL, items });
    expect(row !== undefined && 'text' in row ? row.text : null).not.toBe('Robin Hale');
  });
});

describe('which request a thing belongs to', () => {
  const twoAgents = [gRootAgent(), gAgent({ key: 'a' }), gAgent({ key: 'b' })];
  const twoRequests = gView({
    delegations: [
      gDelegation({ key: 'a', at: AT + 1_000 }),
      gDelegation({ key: 'b', at: AT + 20_000 }),
    ],
    messageTimes: [AT + 10_000],
  });
  const answered = { status: 'answered', answer: 'Yes', laneRootId: LEAD.id } as const;

  type LinesParams = {
    readonly entry: Parameters<typeof spineOfFixture>[0]['entries'][number];
  };

  const linesOf = ({ entry }: LinesParams) =>
    [
      ...requestsOf({
        items: spineOfFixture({ entries: [LEAD, entry], views: [twoRequests], agents: twoAgents }),
      }),
    ]
      .sort((first, second) => first.work.index - second.work.index)
      .map(({ extras }) => extras.map(({ text, atMs }) => [text, atMs]));

  it.each([
    { who: 'an agent', byAgentId: gAgent({ key: 'a' }).id, askedAtMs: AT + 12_000 },
    { who: 'the Lead', byAgentId: gRootAgent().id, askedAtMs: AT + 5_000 },
  ])('keeps your answer under the request that asked, by $who', ({ byAgentId, askedAtMs }) => {
    const entry = questionEntryOf({
      id: 'q',
      atMs: AT + 30_000,
      text: 'Keep the export?',
      askedAtMs,
      byAgentId,
      ...answered,
    });

    expect(linesOf({ entry })).toEqual([[['You answered: Keep the export?', AT + 30_000]], []]);
  });

  it('keeps a push under the request of the agent that made it, however late', () => {
    const entry = eventEntryOf({
      id: 'push',
      kind: 'history_pushed',
      atMs: AT + 30_000,
      payload: { agentId: 'agent-a', branch: 'hl/fix' },
    });

    expect(linesOf({ entry }).map((lines) => lines.length)).toEqual([1, 0]);
  });
});
