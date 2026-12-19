import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import {
  AT,
  gAgent,
  gDelegation,
  gRefusal,
  gResult,
  gRootAgent,
  gView,
  graphOf,
} from '../testing/runGraphFixtures';
import { runGraphOf } from './runGraphOf';

const rowOf = (graph: ReturnType<typeof graphOf>, key: string) => {
  const found = graph.rows.find((row) => row.key === `delegation:delegation-${key}`);
  if (found === undefined) {
    throw new Error(`no row for ${key}`);
  }
  return found;
};

const numbersOf = (graph: ReturnType<typeof graphOf>) => graph.rows.map((row) => row.number);

describe('runGraphOf numbering', () => {
  it('numbers pre-span rows at top level, in order', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1 }),
          gDelegation({ key: 'b', at: AT + 2, role: 'reviewer' }),
        ],
        results: [gResult({ runId: 'run-2', key: 'a' })],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })],
    });
    expect(numbersOf(graph)).toEqual(['1', '2']);
    expect(graph.counts.agents).toBe(2);
  });

  it('puts the agent a run spawns under the newest result that run read', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', role: 'scout' }),
          gDelegation({ key: 'c', at: AT + 3, runId: 'run-2', role: 'reviewer' }),
        ],
        results: [gResult({ runId: 'run-2', key: 'a' })],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' }), gAgent({ key: 'c' })],
    });
    expect(rowOf(graph, 'a').number).toBe('1');
    expect(rowOf(graph, 'b').number).toBe('2');
    expect(rowOf(graph, 'c').number).toBe('1.1');
    expect(rowOf(graph, 'c').depth).toBe(1);
    expect(rowOf(graph, 'c').parentKey).toBe(rowOf(graph, 'a').key);
  });

  it('takes the newest of two results as the parent and lists both in Started by', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', role: 'scout' }),
          gDelegation({ key: 'c', at: AT + 3, runId: 'run-2', role: 'reviewer' }),
        ],
        results: [
          gResult({ runId: 'run-2', key: 'a' }),
          gResult({ runId: 'run-2', key: 'b', role: 'scout' }),
        ],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' }), gAgent({ key: 'c' })],
    });
    expect(rowOf(graph, 'c').number).toBe('2.1');
    expect(rowOf(graph, 'c').story.startedBy.readResultNumbers).toEqual(['1', '2']);
    expect(rowOf(graph, 'c').story.startedBy.parentNumber).toBe('2');
  });

  it('numbers a run woken only by your message at top level and keeps counting', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'b', at: AT + 20, runId: 'run-3', role: 'scout' }),
        ],
        results: [gResult({ runId: 'run-2', key: 'a' })],
        messageTimes: [AT + 10],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })],
    });
    expect(rowOf(graph, 'b').number).toBe('2');
    expect(rowOf(graph, 'b').story.startedBy.isAfterMessage).toBe(true);
    expect(rowOf(graph, 'b').requestIndex).toBe(1);
  });

  it('lets a run woken only by a refusal inherit the refused request parent', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'c', at: AT + 5, runId: 'run-3', role: 'reviewer' }),
        ],
        results: [gResult({ runId: 'run-2', key: 'a' })],
        refusals: [gRefusal({ id: 'r1', at: AT + 3, runId: 'run-2', readBy: 'run-3' })],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'c' })],
    });
    const refused = graph.rows.find((row) => row.kind === 'refusal');
    expect(refused?.number).toBe('1.1');
    expect(rowOf(graph, 'c').number).toBe('1.2');
  });
});

describe('runGraphOf rows', () => {
  it('keeps a retry on the same agent as one row with its tries newest first', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', outcome: 'failed' }),
          gDelegation({ key: 'a2', at: AT + 5, retryOf: 'delegation-a' }),
        ],
      }),
      agents: [gAgent({ key: 'a' }), gAgent({ key: 'a2' })],
    });
    expect(graph.rows).toHaveLength(1);
    const tries = graph.rows[0]?.story.tries ?? [];
    expect(tries.map((entry) => entry.delegationId)).toEqual(['delegation-a2', 'delegation-a']);
    expect(graph.counts.agents).toBe(1);
  });

  it('shows failovers as tries inside one attempt', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({
            key: 'a',
            at: AT + 1,
            result: {
              outcome: 'completed',
              failovers: ['moved Scout from Codex to Claude: signed out'],
            },
          }),
        ],
      }),
      agents: [gAgent({ key: 'a' })],
    });
    expect(graph.rows).toHaveLength(1);
    expect(graph.rows[0]?.story.tries[0]?.failovers).toEqual([
      'moved Scout from Codex to Claude: signed out',
    ]);
  });

  it('makes a replacement by another role its own row, linked both ways', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, outcome: 'blocked' }),
          gDelegation({ key: 'b', at: AT + 2, role: 'investigator', replaces: 'delegation-a' }),
        ],
      }),
      agents: [gAgent({ key: 'a', status: 'blocked' }), gAgent({ key: 'b' })],
    });
    expect(graph.rows).toHaveLength(2);
    expect(rowOf(graph, 'b').replacesKey).toBe(rowOf(graph, 'a').key);
    expect(rowOf(graph, 'b').story.startedBy.replacesNumber).toBe('1');
    expect(rowOf(graph, 'a').replacedByKey).toBe(rowOf(graph, 'b').key);
  });

  it('numbers a helper under its parent and a question scout at top level', () => {
    const graph = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' })],
      }),
      agents: [
        gAgent({ key: 'a' }),
        gAgent({ key: 'helper', parent: 'a' }),
        gAgent({ key: 'scout', sourceKind: 'open_question' }),
      ],
    });
    const helper = graph.rows.find(
      (row) => row.agentId === brandId<AgentId>({ value: 'agent-helper' }),
    );
    const scout = graph.rows.find(
      (row) => row.agentId === brandId<AgentId>({ value: 'agent-scout' }),
    );
    expect(helper?.number).toBe('1.1');
    expect(helper?.story.startedBy.source).toBe('agent');
    expect(helper?.story.startedBy.parentNumber).toBe('1');
    expect(scout?.number).toBe('2');
    expect(scout?.story.startedBy.source).toBe('answer');
  });

  it('numbers a non-Lead run by parent_agent_id', () => {
    const graph = graphOf({
      view: gView({}),
      agents: [
        gRootAgent(),
        gAgent({ key: 'h1' }),
        gAgent({ key: 'h2' }),
        gAgent({ key: 'h11', parent: 'h1' }),
      ],
    });
    expect(numbersOf(graph)).toEqual(['1', '1.1', '1.2', '1.3']);
    expect(graph.counts.agents).toBe(4);
  });

  it('keeps numbers at two levels and names the exact result in Started by', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'c', at: AT + 3, runId: 'run-2', role: 'reviewer' }),
          gDelegation({ key: 'd', at: AT + 5, runId: 'run-3', role: 'tester' }),
          gDelegation({ key: 'e', at: AT + 7, runId: 'run-4', role: 'scout' }),
        ],
        results: [
          gResult({ runId: 'run-2', key: 'a' }),
          gResult({ runId: 'run-3', key: 'c', role: 'reviewer' }),
          gResult({ runId: 'run-4', key: 'd', role: 'tester' }),
        ],
      }),
      agents: [
        gAgent({ key: 'a' }),
        gAgent({ key: 'c' }),
        gAgent({ key: 'd' }),
        gAgent({ key: 'e' }),
      ],
    });
    expect(numbersOf(graph)).toEqual(['1', '1.1', '1.2', '1.3']);
    expect(rowOf(graph, 'd').depth).toBe(1);
    expect(rowOf(graph, 'd').parentKey).toBe(rowOf(graph, 'c').key);
    expect(rowOf(graph, 'd').story.startedBy.parentNumber).toBe('1.1');
    expect(rowOf(graph, 'd').story.startedBy.readResultNumbers).toEqual(['1.1']);
    expect(rowOf(graph, 'e').story.startedBy.parentNumber).toBe('1.2');
  });

  it('counts a second top-level agent apart from the first tree', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', role: 'scout' }),
          gDelegation({ key: 'c', at: AT + 3, runId: 'run-2', role: 'reviewer' }),
          gDelegation({ key: 'd', at: AT + 4, runId: 'run-3', role: 'tester' }),
          gDelegation({ key: 'e', at: AT + 5, runId: 'run-4', role: 'scout' }),
        ],
        results: [
          gResult({ runId: 'run-2', key: 'b', role: 'scout' }),
          gResult({ runId: 'run-3', key: 'c', role: 'reviewer' }),
          gResult({ runId: 'run-4', key: 'd', role: 'tester' }),
        ],
      }),
      agents: [
        gAgent({ key: 'a' }),
        gAgent({ key: 'b' }),
        gAgent({ key: 'c' }),
        gAgent({ key: 'd' }),
        gAgent({ key: 'e' }),
      ],
    });
    expect(numbersOf(graph)).toEqual(['1', '2', '2.1', '2.2', '2.3']);
  });

  it('makes a delegate refusal a Refused row with plain words', () => {
    const graph = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' })],
        refusals: [
          gRefusal({ id: 'r1', at: AT + 2, runId: 'run-1', roles: ['tester'] }),
          gRefusal({ id: 'r2', at: AT + 3, runId: 'run-1', action: 'propose', roles: ['planner'] }),
        ],
      }),
      agents: [gAgent({ key: 'a' })],
    });
    const refused = graph.rows.filter((row) => row.kind === 'refusal');
    expect(refused).toHaveLength(2);
    expect(refused[0]?.stateKey).toBe('refused');
    expect(refused[0]?.stateWord).toBe('Refused');
    expect(refused[0]?.refusal?.reason).toBe(
      'it sent the same brief to the same role again without changing it',
    );
    expect(refused[0]?.noun).toBe('Tester');
    expect(graph.counts.refused).toBe(2);
    expect(graph.counts.agents).toBe(1);
  });

  it('leaves the refusals that are not agents out of the rows', () => {
    const graph = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' })],
        refusals: ['mount', 'release', 'message', 'close', 'stop', 'block', 'edit'].map(
          (action, index) =>
            gRefusal({ id: `r${index}`, at: AT + 2 + index, runId: 'run-1', action }),
        ),
      }),
      agents: [gAgent({ key: 'a' })],
    });
    expect(graph.rows).toHaveLength(1);
  });

  it('folds a spec_invalid refusal into the request that followed it', () => {
    const graph = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 5, runId: 'run-1' })],
        refusals: [
          gRefusal({
            id: 'r1',
            at: AT + 2,
            runId: 'run-1',
            code: 'spec_invalid',
            roles: ['implementer'],
          }),
        ],
      }),
      agents: [gAgent({ key: 'a' })],
    });
    expect(graph.rows).toHaveLength(1);
    expect(graph.rows[0]?.notes).toHaveLength(1);
    expect(graph.rows[0]?.notes[0]?.reason).toBe(
      'the request had no role or no task, or named something that is not there',
    );
  });

  it('keeps a spec_invalid refusal as a row when nothing followed it', () => {
    const graph = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' })],
        refusals: [
          gRefusal({
            id: 'r1',
            at: AT + 9,
            runId: 'run-1',
            code: 'spec_invalid',
            roles: ['implementer'],
          }),
        ],
      }),
      agents: [gAgent({ key: 'a' })],
    });
    expect(graph.rows).toHaveLength(2);
  });
});

describe('runGraphOf states', () => {
  it('keeps one state key per ring from the one state function', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'blocked', at: AT + 1, outcome: 'blocked' }),
          gDelegation({ key: 'stopped', at: AT + 2, outcome: 'stopped' }),
          gDelegation({ key: 'timed', at: AT + 3, outcome: 'timed_out' }),
          gDelegation({ key: 'confirm', at: AT + 4, state: 'awaiting_confirm' }),
          gDelegation({ key: 'skipped', at: AT + 5, closed: 'skipped' }),
          gDelegation({ key: 'running', at: AT + 6, state: 'running' }),
        ],
      }),
      agents: [
        gAgent({ key: 'blocked', status: 'blocked' }),
        gAgent({ key: 'stopped', status: 'stopped' }),
        gAgent({ key: 'timed', status: 'failed' }),
        gAgent({ key: 'confirm', status: 'pending' }),
        gAgent({ key: 'skipped', status: 'skipped' }),
        gAgent({ key: 'running', status: 'running' }),
      ],
    });
    expect(rowOf(graph, 'blocked').stateKey).toBe('blocked');
    expect(rowOf(graph, 'stopped').stateKey).toBe('stopped');
    expect(rowOf(graph, 'timed').stateKey).toBe('timed_out');
    expect(rowOf(graph, 'confirm').stateKey).toBe('needs_approval');
    expect(rowOf(graph, 'skipped').stateKey).toBe('skipped');
    expect(rowOf(graph, 'skipped').closedAs).toBe('skipped');
    expect(rowOf(graph, 'running').stateKey).toBe('running');
    expect(rowOf(graph, 'timed').stateWord).toBe(rowOf(graph, 'timed').state?.word);
  });
});

describe('runGraphOf folds', () => {
  it('folds a finished request of 104 agents into one row with counts', () => {
    const delegations = Array.from({ length: 104 }, (_, index) =>
      gDelegation({ key: `n${index}`, at: AT + index, runId: 'run-1', role: 'scout' }),
    );
    const agents = delegations.map((delegation) =>
      gAgent({ key: delegation.id.replace('delegation-', '') }),
    );
    const graph = graphOf({ view: gView({ delegations }), agents });
    expect(graph.counts.agents).toBe(104);
    expect(graph.items).toHaveLength(1);
    const item = graph.items[0];
    expect(item?.kind).toBe('fold');
    expect(item?.kind === 'fold' ? item.fold.agentCount : 0).toBe(104);
    expect(item?.kind === 'fold' ? item.fold.countsByState.done : 0).toBe(104);
  });

  it('keeps the running request open and folds the closed one before it', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' }),
          gDelegation({ key: 'b', at: AT + 30, runId: 'run-2', state: 'running' }),
          gDelegation({ key: 'c', at: AT + 31, runId: 'run-2', state: 'running' }),
        ],
        messageTimes: [AT + 20],
      }),
      agents: [
        gAgent({ key: 'a' }),
        gAgent({ key: 'b', status: 'running' }),
        gAgent({ key: 'c', status: 'running' }),
      ],
    });
    expect(graph.items.map((item) => item.kind)).toEqual(['fold', 'row', 'row']);
  });

  it('does not fold a failure the Lead has not read yet', () => {
    const view = gView({
      delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', outcome: 'failed' })],
    });
    const unread = graphOf({ view, agents: [gAgent({ key: 'a', status: 'failed' })] });
    expect(unread.items.map((item) => item.kind)).toEqual(['row']);
    const read = graphOf({
      view: gView({
        delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', outcome: 'failed' })],
        results: [gResult({ runId: 'run-2', key: 'a', outcome: 'failed' })],
      }),
      agents: [gAgent({ key: 'a', status: 'failed' })],
    });
    expect(read.items.map((item) => item.kind)).toEqual(['fold']);
  });
});

describe('runGraphOf story', () => {
  it('reads the first line from the envelope, then the summary, then the state word', () => {
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({
            key: 'env',
            at: AT + 1,
            result: {
              outcome: 'completed',
              declared: {
                summary: 'A summary line',
                envelope: {
                  verdict: 'not_ok',
                  said: 'Two retry tests fail.',
                  needs: '',
                  notes: [],
                },
              },
            },
          }),
          gDelegation({
            key: 'sum',
            at: AT + 2,
            result: { outcome: 'completed', declared: { summary: 'Dedupe on the event id.' } },
          }),
          gDelegation({ key: 'bare', at: AT + 3 }),
        ],
      }),
      agents: [gAgent({ key: 'env' }), gAgent({ key: 'sum' }), gAgent({ key: 'bare' })],
    });
    expect(rowOf(graph, 'env').story.firstLine).toBe('Two retry tests fail.');
    expect(rowOf(graph, 'env').story.verdict).toBe('not_ok');
    expect(rowOf(graph, 'sum').story.firstLine).toBe('Dedupe on the event id.');
    expect(rowOf(graph, 'sum').story.verdict).toBeNull();
    expect(rowOf(graph, 'bare').story.firstLine).toBe(rowOf(graph, 'bare').stateWord);
  });

  it('collects what an agent made, its model and its spend', () => {
    const agentId = brandId<AgentId>({ value: 'agent-a' });
    const graph = graphOf({
      view: gView({
        delegations: [
          gDelegation({
            key: 'a',
            at: AT + 1,
            routing: { provider: 'codex', model: 'gpt-6', effort: 'medium' },
            result: {
              outcome: 'completed',
              artifacts: [{ id: 'report-1', title: 'Trace of the retry', kind: 'report' }],
              openQuestions: [{ text: 'How many retries?' }],
              verified: {
                changedFiles: [{ path: 'src/postCredit.ts', ownership: 'attempt' }],
                changedTotals: { files: 4, added: 38, removed: 12 },
                pullRequest: { url: 'https://github.com/northwind/payments-api/pull/12' },
                publish: { state: 'pushed', mode: 'push', tries: 1 },
              },
            },
          }),
        ],
      }),
      agents: [gAgent({ key: 'a' })],
      spend: new Map([[agentId, 0.58]]),
    });
    const story = rowOf(graph, 'a').story;
    expect(story.made.changedFileCount).toBe(1);
    expect(story.made.changedTotals).toEqual({ files: 4, added: 38, removed: 12 });
    expect(story.made.pullRequest?.host).toBe('github');
    expect(story.made.isPushed).toBe(true);
    expect(story.made.reportCount).toBe(1);
    expect(story.made.questionCount).toBe(1);
    expect(story.provider).toBe('codex');
    expect(story.model).toBe('gpt-6');
    expect(story.effort).toBe('medium');
    expect(story.spendUsd).toBe(0.58);
  });
});

describe('runGraphOf cost', () => {
  it('memoizes on the tree view identity and builds 160 rows under 16 ms', () => {
    const delegations = Array.from({ length: 160 }, (_, index) =>
      gDelegation({
        key: `p${index}`,
        at: AT + index,
        runId: index % 10 === 0 ? 'run-1' : `run-${index}`,
        role: 'scout',
      }),
    );
    const agents = delegations.map((delegation) =>
      gAgent({ key: delegation.id.replace('delegation-', '') }),
    );
    const results = delegations.map((delegation, index) =>
      gResult({ runId: `run-${index + 1}`, key: delegation.id.replace('delegation-', '') }),
    );
    const spend = new Map<AgentId, number>();
    const timings: Array<number> = [];
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const view = gView({ delegations, results });
      const start = performance.now();
      const graph = graphOf({ view, agents, spend });
      timings.push(performance.now() - start);
      expect(graph.rows).toHaveLength(160);
      expect(graphOf({ view, agents, spend })).toBe(graph);
    }
    expect(Math.min(...timings)).toBeLessThan(16);
  });

  it('builds a new graph when the agents change', () => {
    const view = gView({ delegations: [gDelegation({ key: 'a', at: AT + 1 })] });
    const first = runGraphOf({
      view,
      agents: [gAgent({ key: 'a' })],
      turnByAgentId: {},
      openQuestionsByAgentId: {},
      spendByAgentId: new Map(),
    });
    const second = runGraphOf({
      view,
      agents: [gAgent({ key: 'a', status: 'running' })],
      turnByAgentId: {},
      openQuestionsByAgentId: {},
      spendByAgentId: new Map(),
    });
    expect(second).not.toBe(first);
    expect(second.rows[0]?.stateKey).toBe('running');
  });
});
