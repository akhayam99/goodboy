import { describe, expect, it } from 'vitest';
import { brandId, type Agent, type AutoDelegationId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { aPlanRow, anArtifactRow } from '../testing/autoViewFixtures';
import { agentEventsOf } from './agentEventsOf';
import type { AgentEvent, AgentEventKind, AgentEventPart } from './agentEventTypes';
import {
  AT,
  gAgent,
  gDelegation,
  gRefusal,
  gResult,
  gView,
  graphOf,
} from '../testing/runGraphFixtures';

type Params = {
  readonly view: AutoTreeView;
  readonly agents: ReadonlyArray<Agent>;
};

const eventsOf = ({ view, agents }: Params): ReadonlyArray<AgentEvent> =>
  agentEventsOf({ view, graph: graphOf({ view, agents }) });

type KindParams = {
  readonly events: ReadonlyArray<AgentEvent>;
  readonly kind: AgentEventKind;
};

const ofKind = ({ events, kind }: KindParams): ReadonlyArray<AgentEvent> =>
  events.filter((event) => event.kind === kind);

type PartsParams = {
  readonly parts: ReadonlyArray<AgentEventPart>;
};

const sentenceOf = ({ parts }: PartsParams): string =>
  parts
    .map((part) =>
      part.kind === 'text'
        ? part.text
        : `${part.noun}${part.number === null ? '' : ` ${part.number}`}`,
    )
    .join(' ');

const verdictResult = (verdict: string) => ({
  outcome: 'completed',
  declared: { envelope: { verdict, said: 'Said it.', needs: '', notes: [] } },
});

describe('agentEventsOf', () => {
  it('says what an agent changed with the totals and whether it pushed', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          at: AT + 1,
          result: {
            outcome: 'completed',
            verified: {
              changedFiles: [
                { path: 'src/postCredit.ts', ownership: 'attempt' },
                { path: 'src/retryPolicy.ts', ownership: 'attempt' },
              ],
              changedTotals: { files: 2, added: 38, removed: 12 },
              publish: { state: 'pushed', mode: 'push', tries: 1 },
            },
          },
        }),
        gDelegation({
          key: 'b',
          at: AT + 2,
          result: {
            outcome: 'completed',
            verified: {
              changedFiles: [{ path: 'src/ledger.ts', ownership: 'attempt' }],
              changedTotals: { files: 1, added: 3, removed: 0 },
            },
          },
        }),
      ],
    });
    const events = ofKind({
      events: eventsOf({ view, agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })] }),
      kind: 'changed_files',
    });
    expect(events).toHaveLength(2);
    const pushed = events.find((event) => event.subjectKey === 'delegation:delegation-a');
    const kept = events.find((event) => event.subjectKey === 'delegation:delegation-b');
    expect(sentenceOf({ parts: pushed?.parts ?? [] })).toBe(
      'Implementer 1 changed 2 files (+38 -12) and pushed them',
    );
    expect(pushed?.tone).toBe('ok');
    expect(pushed?.detail).toEqual({
      kind: 'changed_files',
      fileCount: 2,
      totals: { files: 2, added: 38, removed: 12 },
      isPushed: true,
    });
    expect(sentenceOf({ parts: kept?.parts ?? [] })).toBe(
      'Implementer 2 changed 1 file (+3 -0), not pushed',
    );
    expect(kept?.tone).toBe('neutral');
    expect(pushed?.subjectAgentId).toBe(
      graphOf({ view, agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })] }).rows[0]?.agentId,
    );
  });

  it('says a verdict only when it is not ok, with its tone', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, role: 'reviewer', result: verdictResult('ok') }),
        gDelegation({ key: 'b', at: AT + 2, role: 'reviewer', result: verdictResult('not_ok') }),
        gDelegation({ key: 'c', at: AT + 3, role: 'reviewer', result: verdictResult('blocked') }),
      ],
    });
    const events = ofKind({
      events: eventsOf({
        view,
        agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' }), gAgent({ key: 'c' })],
      }),
      kind: 'verdict',
    });
    const byKey = new Map(events.map((event) => [event.subjectKey, event]));
    expect(byKey.has('delegation:delegation-a')).toBe(false);
    expect(sentenceOf({ parts: byKey.get('delegation:delegation-b')?.parts ?? [] })).toBe(
      'Reviewer 2 said not ok',
    );
    expect(byKey.get('delegation:delegation-b')?.tone).toBe('bad');
    expect(byKey.get('delegation:delegation-c')?.tone).toBe('warn');
  });

  it('says a refusal with its plain reason and never the code', () => {
    const view = gView({
      delegations: [gDelegation({ key: 'a', at: AT + 1, runId: 'run-1' })],
      refusals: [gRefusal({ id: 'r1', at: AT + 5, runId: 'run-1', code: 'same_brief_relaunch' })],
    });
    const events = ofKind({
      events: eventsOf({ view, agents: [gAgent({ key: 'a' })] }),
      kind: 'refused',
    });
    expect(events).toHaveLength(1);
    const event = events[0];
    expect(event?.tone).toBe('bad');
    expect(event?.subjectAgentId).toBeNull();
    expect(event?.subjectKey).toBe('refusal:r1');
    const sentence = sentenceOf({ parts: event?.parts ?? [] });
    expect(sentence).toMatch(/^Tester \d+ was refused: .+/);
    expect(sentence).not.toContain('same_brief_relaunch');
    expect(event?.detail?.kind).toBe('reason');
  });

  it('says a move to another provider or model from the failovers', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          at: AT + 1,
          role: 'scout',
          result: {
            outcome: 'completed',
            failovers: ['moved Scout from Codex to Claude: signed out'],
          },
        }),
      ],
    });
    const events = ofKind({
      events: eventsOf({ view, agents: [gAgent({ key: 'a' })] }),
      kind: 'moved',
    });
    expect(events).toHaveLength(1);
    expect(sentenceOf({ parts: events[0]?.parts ?? [] })).toBe(
      'Scout 1 moved from Codex to Claude: signed out',
    );
    expect(events[0]?.tone).toBe('warn');
    expect(events[0]?.detail).toEqual({
      kind: 'moved',
      from: 'Codex',
      to: 'Claude',
      reason: 'signed out',
    });
  });

  it('keeps an unreadable failover line as a plain move', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          at: AT + 1,
          result: { outcome: 'completed', failovers: ['switched'] },
        }),
      ],
    });
    const events = ofKind({
      events: eventsOf({ view, agents: [gAgent({ key: 'a' })] }),
      kind: 'moved',
    });
    expect(sentenceOf({ parts: events[0]?.parts ?? [] })).toBe(
      'Implementer 1 moved to another model',
    );
  });

  it('says the Lead sent an agent back after a bad result and continued after a good one', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', outcome: 'failed' }),
        gDelegation({ key: 'a2', at: AT + 5, retryOf: 'delegation-a' }),
        gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', role: 'reviewer' }),
        gDelegation({ key: 'b2', at: AT + 6, role: 'reviewer', retryOf: 'delegation-b' }),
      ],
    });
    const agents = [
      gAgent({ key: 'a' }),
      gAgent({ key: 'a2' }),
      gAgent({ key: 'b' }),
      gAgent({ key: 'b2' }),
    ];
    const events = eventsOf({ view, agents });
    const back = ofKind({ events, kind: 'sent_back' });
    const kept = ofKind({ events, kind: 'continued' });
    expect(back).toHaveLength(1);
    expect(sentenceOf({ parts: back[0]?.parts ?? [] })).toBe('Lead sent Implementer 1 back');
    expect(back[0]?.otherAgentIds).toEqual([view.tree.rootAgentId]);
    expect(back[0]?.atMs).toBe(AT + 5);
    expect(kept).toHaveLength(1);
    expect(sentenceOf({ parts: kept[0]?.parts ?? [] })).toBe(
      'Lead continued with Reviewer 2 after its result',
    );
  });

  it('counts a retry after a not ok verdict as sent back', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, role: 'reviewer', result: verdictResult('not_ok') }),
        gDelegation({ key: 'a2', at: AT + 5, role: 'reviewer', retryOf: 'delegation-a' }),
      ],
    });
    const events = eventsOf({ view, agents: [gAgent({ key: 'a' }), gAgent({ key: 'a2' })] });
    expect(ofKind({ events, kind: 'sent_back' })).toHaveLength(1);
  });

  it('says an agent asked you', () => {
    const view = gView({
      delegations: [
        gDelegation({
          key: 'a',
          at: AT + 1,
          result: {
            outcome: 'completed',
            openQuestions: [{ text: 'How many retries?' }, { text: 'Which queue?' }],
          },
        }),
      ],
    });
    const events = ofKind({
      events: eventsOf({ view, agents: [gAgent({ key: 'a' })] }),
      kind: 'asked_you',
    });
    expect(sentenceOf({ parts: events[0]?.parts ?? [] })).toBe(
      'Implementer 1 asked you 2 questions',
    );
    expect(events[0]?.tone).toBe('warn');
  });

  it('says a plan written and approved, and a report written', () => {
    const plan = aPlanRow({ approvalState: 'approved', approvedRevision: 2, revision: 2 });
    const report = anArtifactRow({ id: 'artifact-report', kind: 'report', title: 'Retry trace' });
    const view: AutoTreeView = {
      ...gView({
        delegations: [
          gDelegation({ key: 'planner', at: AT + 1, role: 'planner' }),
          gDelegation({ key: 'writer', at: AT + 2, role: 'scout' }),
        ],
      }),
      artifacts: [
        plan,
        {
          ...report,
          artifact: {
            ...report.artifact,
            ownerDelegationId: brandId<AutoDelegationId>({ value: 'delegation-writer' }),
          },
        },
      ],
    };
    const events = eventsOf({
      view,
      agents: [gAgent({ key: 'planner' }), gAgent({ key: 'writer' })],
    });
    expect(sentenceOf({ parts: ofKind({ events, kind: 'plan_written' })[0]?.parts ?? [] })).toBe(
      'Planner 1 wrote a plan',
    );
    const approved = ofKind({ events, kind: 'plan_approved' })[0];
    expect(sentenceOf({ parts: approved?.parts ?? [] })).toBe('You approved Plan v2');
    expect(approved?.tone).toBe('ok');
    expect(approved?.subjectKey).toBe('delegation:delegation-planner');
    const wrote = ofKind({ events, kind: 'report_written' })[0];
    expect(sentenceOf({ parts: wrote?.parts ?? [] })).toBe('Scout 2 wrote a report');
    expect(wrote?.detail).toEqual({ kind: 'artifact', title: 'Retry trace', revision: 1 });
  });

  it('does not say an approval for a plan still waiting', () => {
    const view: AutoTreeView = {
      ...gView({ delegations: [gDelegation({ key: 'planner', at: AT + 1, role: 'planner' })] }),
      artifacts: [aPlanRow({})],
    };
    const events = eventsOf({ view, agents: [gAgent({ key: 'planner' })] });
    expect(ofKind({ events, kind: 'plan_written' })).toHaveLength(1);
    expect(ofKind({ events, kind: 'plan_approved' })).toHaveLength(0);
  });

  it('says your request and files each event under its request', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, runId: 'run-1', result: verdictResult('blocked') }),
        gDelegation({ key: 'b', at: AT + 10_000, runId: 'run-2', result: verdictResult('not_ok') }),
      ],
      messageTimes: [AT + 5_000],
    });
    const events = eventsOf({ view, agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })] });
    const request = ofKind({ events, kind: 'your_request' })[0];
    expect(sentenceOf({ parts: request?.parts ?? [] })).toBe('You asked');
    expect(request?.detail).toEqual({
      kind: 'request',
      text: 'Please look at the duplicate credit in Harborline',
    });
    expect(request?.subjectKey).toBeNull();
    const verdicts = ofKind({ events, kind: 'verdict' });
    expect(verdicts.map((event) => event.requestIndex)).toEqual([1, 0]);
  });

  it('lists the events newest first', () => {
    const view = gView({
      delegations: [
        gDelegation({ key: 'a', at: AT + 1, result: verdictResult('ok') }),
        gDelegation({ key: 'b', at: AT + 100, result: verdictResult('not_ok') }),
      ],
      messageTimes: [AT + 50],
    });
    const events = eventsOf({ view, agents: [gAgent({ key: 'a' }), gAgent({ key: 'b' })] });
    const times = events.map((event) => event.atMs);
    expect(times).toEqual([...times].sort((first, second) => second - first));
    expect(new Set(events.map((event) => event.key)).size).toBe(events.length);
  });
});

describe('request folds', () => {
  it('count the same states and reports as the graph', () => {
    const delegations = [
      gDelegation({
        key: 'a',
        at: AT + 1,
        runId: 'run-1',
        result: {
          outcome: 'completed',
          artifacts: [{ id: 'report-1', title: 'Trace', kind: 'report' }],
        },
      }),
      gDelegation({ key: 'b', at: AT + 2, runId: 'run-1', outcome: 'failed' }),
      gDelegation({ key: 'c', at: AT + 3, runId: 'run-1', role: 'reviewer' }),
      gDelegation({
        key: 'd',
        at: AT + 30,
        runId: 'run-2',
        result: {
          outcome: 'completed',
          artifacts: [{ id: 'report-2', title: 'More', kind: 'report' }],
        },
      }),
    ];
    const view = gView({
      delegations,
      results: [
        gResult({ runId: 'run-2', key: 'b', outcome: 'failed' }),
        gResult({ runId: 'run-3', key: 'd' }),
      ],
      refusals: [gRefusal({ id: 'r1', at: AT + 4, runId: 'run-1' })],
      messageTimes: [AT + 20],
    });
    const graph = graphOf({
      view,
      agents: [
        gAgent({ key: 'a' }),
        gAgent({ key: 'b', status: 'failed' }),
        gAgent({ key: 'c' }),
        gAgent({ key: 'd' }),
      ],
    });
    expect(graph.folds).toHaveLength(2);
    const sum = (pick: (fold: (typeof graph.folds)[number]) => number): number =>
      graph.folds.reduce((total, fold) => total + pick(fold), 0);
    expect(sum((fold) => fold.agentCount)).toBe(graph.counts.agents);
    expect(sum((fold) => fold.refusedCount)).toBe(graph.counts.refused);
    expect(sum((fold) => fold.reportCount)).toBe(
      graph.rows.reduce((total, row) => total + row.story.made.reportCount, 0),
    );
    const merged: Record<string, number> = {};
    for (const fold of graph.folds) {
      for (const [state, count] of Object.entries(fold.countsByState)) {
        merged[state] = (merged[state] ?? 0) + count;
      }
    }
    expect(merged).toEqual(graph.counts.byState);
    const first = graph.folds.find((fold) => fold.requestIndex === 0);
    expect(first?.countsByState.failed).toBe(1);
    expect(first?.reportCount).toBe(1);
    expect(first?.startedAtMs).toBe(AT + 1);
    expect(first?.endedAtMs).toBeGreaterThanOrEqual(AT + 4);
  });
});
