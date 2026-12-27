// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorkEvent } from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type SessionContextItemId,
  type WorkspaceId,
} from '@goodboy/types';
import { gAgent, gDelegation, gRootAgent, gView, AT } from '../../auto/testing/runGraphFixtures';
import { FIXTURE_ROOT, FIXTURE_SESSION } from '../../auto/testing/autoViewFixtures';
import type { JobActivityFacts } from '../../../store/slices/history/jobFactsByAgentId';
import { sessionSpineOf } from './sessionSpineOf';
import type { SpineFact, SpineItem, SpineRequest, SpineRun } from './sessionSpineTypes';
import {
  SPINE_NOW,
  agentEntryOf,
  bigSpineEntriesOf,
  eventEntryOf,
  isoOf,
  questionEntryOf,
  requestsOf,
  runsOf,
  spineOfFixture,
} from '../testing/spineFixtures';

const LEAD_ENTRY = agentEntryOf({ agent: gRootAgent(), kind: 'auto' });

const view = gView({
  delegations: [gDelegation({ key: 'a', at: AT + 1_000 })],
  messageTimes: [AT],
});

const agents = [gRootAgent(), gAgent({ key: 'a' })];

const factsOf = ({ items }: { readonly items: ReadonlyArray<SpineItem> }) =>
  items.flatMap((item): ReadonlyArray<SpineFact> => (item.kind === 'fact' ? [item] : []));

const leadOf = ({ items }: { readonly items: ReadonlyArray<SpineItem> }): SpineRun => {
  const [run] = runsOf({ items });
  if (run === undefined) {
    throw new Error('no run');
  }
  return run;
};

const requestOf = ({ items }: { readonly items: ReadonlyArray<SpineItem> }): SpineRequest => {
  const request = requestsOf({ items }).at(-1);
  if (request === undefined) {
    throw new Error('no request');
  }
  return request;
};

const leadSpine = ({
  extra = [],
}: { readonly extra?: Parameters<typeof spineOfFixture>[0]['entries'] } = {}) =>
  spineOfFixture({ entries: [LEAD_ENTRY, ...extra], views: [view], agents });

describe('sessionSpineOf', () => {
  it('keeps an open question that has no run out of the spine', () => {
    const items = spineOfFixture({ entries: [questionEntryOf({ id: 'q-open', atMs: AT })] });
    expect(items).toEqual([]);
  });

  it('gives one entry for each thing asked of a Lead, at the time it was asked', () => {
    const long = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1_000 }),
        gDelegation({ key: 'b', at: AT + 1_200_000 }),
      ],
      messageTimes: [AT + 600_000],
    });
    const items = spineOfFixture({
      entries: [LEAD_ENTRY],
      views: [long],
      agents: [...agents, gAgent({ key: 'b' })],
    });
    const requests = requestsOf({ items });

    expect(requests.map(({ work }) => work.index)).toEqual([1, 0]);
    expect(requests.map(({ atMs }) => atMs)).toEqual([AT + 600_000, long.tree.createdAt]);
    expect(requests.map(({ work }) => work.rows.map(({ row }) => row.agentId))).toEqual([
      ['agent-b'],
      ['agent-a'],
    ]);
    expect(runsOf({ items })).toEqual([]);
  });

  it('takes the answer of a Lead from what it said, and says when it is not read yet', () => {
    const asked = { entries: [LEAD_ENTRY], views: [view], agents };
    const speech = {
      texts: [{ startMs: AT + 9_000, endMs: AT + 9_000, text: 'The credit is right now.' }],
      readMs: [AT],
      editMs: [],
      fromMs: AT,
      missing: 'gone',
    } as const;
    const read = requestOf({
      items: spineOfFixture({ ...asked, speechByLeadId: new Map([[FIXTURE_ROOT, speech]]) }),
    });
    const lines = requestsOf({
      items: spineOfFixture({ ...asked, speechByLeadId: new Map([[FIXTURE_ROOT, speech]]) }),
    }).map(({ work }) => work.answer?.line);

    expect(lines).toContain('The credit is right now.');
    expect(read.leadAgentId).toBe(FIXTURE_ROOT);
    expect(requestOf({ items: spineOfFixture(asked) }).work.answerGap).toBe('reading');
  });

  it('does not say a pull request twice when an entry already holds it', () => {
    const url = 'https://github.com/harborline/payments-api/pull/311';
    const opened = gView({
      delegations: [
        gDelegation({
          key: 'a',
          at: AT + 1_000,
          result: { outcome: 'completed', verified: { pullRequest: { url } } },
        }),
      ],
    });
    const factOfUrl = (of: string) =>
      eventEntryOf({ id: of, kind: 'pr_created', atMs: AT + 2_000, payload: { url: of } });
    const items = spineOfFixture({
      entries: [LEAD_ENTRY, factOfUrl(url), factOfUrl(`${url}9`)],
      views: [opened],
      agents,
    });

    expect(requestOf({ items }).work.results.requests.map((request) => request.url)).toEqual([url]);
    expect(factsOf({ items }).map(({ id }) => id)).toEqual([`event:${url}9`]);
  });

  it('draws a job as a ring named by the job with the job state', () => {
    const rewriter = gAgent({ key: 'rw', status: 'blocked' });
    const facts: JobActivityFacts = {
      kind: 'rebase',
      title: 'Rebase on main',
      word: 'Stopped',
      phase: 'waiting',
      isAutomatic: false,
      mountId: null,
    };
    const items = sessionSpineOf({
      entries: [agentEntryOf({ agent: rewriter, kind: 'rewriter' })],
      autoViews: [],
      agents: [rewriter],
      turnByAgentId: new Map(),
      openQuestions: [],
      spendByAgentId: new Map(),
      resolveFactsByAgentId: new Map(),
      jobFactsByAgentId: new Map([[rewriter.id, facts]]),
      autoFactsByAgentId: new Map(),
      endedAgentIds: new Set(),
      unreadAgentIds: new Set(),
      mounts: [],
      speechByLeadId: new Map(),
      known: [],
      now: SPINE_NOW,
    });
    const run = leadOf({ items });
    expect(run.runKind).toBe('job');
    expect(run.title).toBe('Rebase on main');
    expect(run.state).toBe('stopped');
  });

  it('puts a signed history event in the rewriter lane and folds the rest by batch', () => {
    const rewriter = gAgent({ key: 'rw', status: 'blocked' });
    const signed = eventEntryOf({
      id: 'h-signed',
      kind: 'history_stopped',
      atMs: AT + 2_000,
      payload: { agentId: rewriter.id, origin: 'rebase', files: ['ledger.ts'], mountId: 'm1' },
    });
    const first = eventEntryOf({
      id: 'h-1',
      kind: 'history_rewritten',
      atMs: AT + 10_000,
      payload: {
        origin: 'rebase',
        batchId: 'b1',
        mountId: 'm1',
        branch: 'hl/a',
        projectName: 'payments-api',
      },
    });
    const second = eventEntryOf({
      id: 'h-2',
      kind: 'history_rewritten',
      atMs: AT + 11_000,
      payload: {
        origin: 'rebase',
        batchId: 'b1',
        mountId: 'm2',
        branch: 'hl/b',
        projectName: 'ledger-core',
      },
    });
    const items = spineOfFixture({
      entries: [agentEntryOf({ agent: rewriter, kind: 'rewriter' }), signed, first, second],
      agents: [rewriter],
    });
    expect(leadOf({ items }).events.map((event) => event.id)).toEqual([
      expect.stringContaining('h-signed'),
    ]);
    const facts = factsOf({ items });
    expect(facts).toHaveLength(1);
    expect(facts[0]?.text).toContain('Rebased 2 branches');
    expect(facts[0]?.details.length).toBeGreaterThan(0);
  });

  it('draws pull request, branch and project events as facts with no author', () => {
    const facts = factsOf({
      items: spineOfFixture({
        entries: [
          eventEntryOf({
            id: 'pr',
            kind: 'pr_merged',
            atMs: AT + 1_000,
            payload: { number: 311, title: 'Fix duplicate credit' },
          }),
          eventEntryOf({
            id: 'br',
            kind: 'branch_created',
            atMs: AT + 2_000,
            payload: { branch: 'hl/fix-duplicate-credit' },
          }),
        ],
      }),
    });
    expect(facts).toHaveLength(2);
    expect(facts.every((fact) => fact.parts.every((part) => part.kind !== 'agent'))).toBe(true);
    expect(facts.map((fact) => fact.text).join(' ')).toContain('311');
  });

  it('draws a closed workflow event as a fact', () => {
    const facts = factsOf({
      items: spineOfFixture({
        entries: [
          eventEntryOf({
            id: 'wf',
            kind: 'workflow_closed',
            atMs: AT + 1_000,
            payload: { workflowName: 'Settlement export', runId: 'run-1' },
          }),
        ],
      }),
    });
    expect(facts[0]?.text).toContain('Settlement export');
  });

  it('draws script and check events as facts', () => {
    const work: WorkEvent = {
      id: 'w1',
      runId: 'run-w1',
      sessionId: FIXTURE_SESSION,
      mountId: brandId<MountId>({ value: 'm1' }),
      agentId: null,
      kind: 'script',
      startedAt: AT + 1_000,
      endedAt: AT + 2_000,
      exitCode: 0,
      payload: { name: 'pnpm test:export' },
    };
    const facts = factsOf({
      items: spineOfFixture({
        entries: [
          {
            kind: 'work',
            id: 'work:w1',
            at: isoOf({ atMs: AT + 1_000 }),
            work,
            mountName: 'payments-api',
          },
        ],
      }),
    });
    expect(facts[0]?.text).toContain('pnpm test:export');
    expect(facts[0]?.parts.every((part) => part.kind !== 'agent')).toBe(true);
  });

  it('leaves an open question to its own place, and keeps your answer under the request', () => {
    const lane = { byAgentId: agents[1]?.id ?? FIXTURE_ROOT, laneRootId: LEAD_ENTRY.id };
    const items = leadSpine({
      extra: [
        questionEntryOf({ id: 'q-open', atMs: AT + 3_000, ...lane }),
        questionEntryOf({
          id: 'q-done',
          atMs: AT + 4_000,
          status: 'answered',
          text: 'Keep the old export?',
          ...lane,
        }),
      ],
    });

    expect(factsOf({ items })).toEqual([]);
    expect(requestsOf({ items }).flatMap(({ extras }) => extras.map(({ text }) => text))).toEqual([
      'You answered: Keep the old export?',
    ]);
  });

  it('turns an answered question with no run into a fact', () => {
    const facts = factsOf({
      items: spineOfFixture({
        entries: [
          questionEntryOf({
            id: 'q-done',
            atMs: AT,
            status: 'answered',
            text: 'Keep the old export?',
          }),
        ],
      }),
    });
    expect(facts[0]?.text).toBe('You answered: Keep the old export?');
  });

  it('draws learnings with no run as facts', () => {
    const facts = factsOf({
      items: spineOfFixture({
        entries: [
          {
            kind: 'learning',
            id: 'learning:l1',
            at: isoOf({ atMs: AT }),
            item: {
              id: brandId<SessionContextItemId>({ value: 'l1' }),
              sessionId: FIXTURE_SESSION,
              workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
              kind: 'learning',
              title: 'Credits retry',
              text: 'Retried events post twice',
              topic: null,
              source: null,
              audience: [],
              status: 'active',
              createdAt: isoOf({ atMs: AT }),
              projectName: null,
              isSessionDeleted: false,
              updatedAt: isoOf({ atMs: AT }),
            },
          },
        ],
      }),
    });
    expect(facts[0]?.text).toContain('Credits retry');
  });

  it('writes one line per agent and request for decisions with an author', () => {
    const entries = [
      eventEntryOf({
        id: 'd1',
        kind: 'decisions_changed',
        atMs: AT + 2_000,
        payload: { agentId: 'agent-a', added: 1 },
      }),
      eventEntryOf({
        id: 'd2',
        kind: 'decisions_changed',
        atMs: AT + 3_000,
        payload: { agentId: 'agent-a', replaced: 1 },
      }),
      eventEntryOf({
        id: 'd3',
        kind: 'decisions_changed',
        atMs: AT + 4_000,
        payload: { agentId: FIXTURE_ROOT, added: 3 },
      }),
    ];
    const items = leadSpine({ extra: entries });
    const lines = requestsOf({ items }).flatMap(({ extras }) => extras);
    expect(lines.map((event) => event.text).sort()).toEqual([
      'Implementer 1 changed 2 decisions',
      'Lead changed 3 decisions',
    ]);
    expect(lines.every((event) => event.openLabel === 'Open in Context')).toBe(true);
  });

  it('puts a consolidation after the run finished under its request', () => {
    const finish = eventEntryOf({
      id: 'dc',
      kind: 'decisions_changed',
      atMs: view.tree.updatedAt + 1_000,
      payload: { consolidatedAfter: 'the run finished', merged: 2 },
    });
    const items = leadSpine({ extra: [finish] });
    expect(requestsOf({ items }).flatMap(({ extras }) => extras.map(({ text }) => text))).toEqual([
      'Context consolidated after the run finished',
    ]);
    expect(factsOf({ items })).toEqual([]);
  });

  it('folds other consolidations into one fact per day and keeps every reason', () => {
    const day = AT - 36 * 3_600_000;
    const entries = Array.from({ length: 6 }, (_, index) =>
      eventEntryOf({
        id: `c${index}`,
        kind: 'decisions_changed',
        atMs: day + index * 60_000,
        payload: { consolidatedAfter: `#${600 + index} merged`, merged: 1 },
      }),
    );
    const facts = factsOf({ items: spineOfFixture({ entries }) });
    expect(facts).toHaveLength(1);
    expect(facts[0]?.text).toBe('Context consolidated 6 times');
    expect(facts[0]?.details).toHaveLength(6);
    expect(facts[0]?.details[0]).toBe('After #600 merged');
  });

  it('folds decisions with no author and no reason into one You changed decisions per day', () => {
    const entries = [
      eventEntryOf({
        id: 'u1',
        kind: 'decisions_changed',
        atMs: AT + 1_000,
        payload: { added: 1 },
      }),
      eventEntryOf({
        id: 'u2',
        kind: 'decisions_changed',
        atMs: AT + 2_000,
        payload: { added: 1 },
      }),
      eventEntryOf({ id: 'u3', kind: 'decisions_changed', atMs: AT + 3_000, payload: {} }),
    ];
    const facts = factsOf({ items: spineOfFixture({ entries }) });
    expect(facts).toHaveLength(1);
    expect(facts[0]?.text).toBe('You changed decisions twice');
  });

  it('puts Today, now on the first day rule and names older days', () => {
    const items = spineOfFixture({
      entries: [
        eventEntryOf({
          id: 'p1',
          kind: 'pr_merged',
          atMs: SPINE_NOW - 60_000,
          payload: { number: 1 },
        }),
        eventEntryOf({
          id: 'p2',
          kind: 'pr_merged',
          atMs: SPINE_NOW - 30 * 3_600_000,
          payload: { number: 2 },
        }),
      ],
    });
    const days = items.flatMap((item) => (item.kind === 'day' ? [item.label] : []));
    expect(days[0]).toBe('Today, now');
    expect(days).toHaveLength(2);
    expect(days[1]).not.toBe('Today, now');
  });

  it('marks the request of an unread agent', () => {
    const run = requestOf({
      items: spineOfFixture({
        entries: [LEAD_ENTRY],
        views: [view],
        agents,
        unread: ['agent-a'],
      }),
    });
    expect(run.isUnread).toBe(true);
    const read = requestOf({ items: leadSpine() });
    expect(read.isUnread).toBe(false);
  });

  it('builds 32 trees and 876 decision rows into one spine', () => {
    const items = spineOfFixture({ entries: bigSpineEntriesOf() });
    expect(items.length).toBeGreaterThan(32);
  });
});
