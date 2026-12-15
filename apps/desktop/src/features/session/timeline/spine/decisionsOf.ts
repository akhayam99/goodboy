import { countNoun } from '../../../../shared/utils/countNoun';
import { requestBoundariesOf } from '../../../auto/graph/requestBoundariesOf';
import { requestIndexOf } from '../../../auto/graph/requestIndexOf';
import type { TimelineEventEntry } from '../buildTimelineGroups';
import { addDecisionTotals } from '../laneFacts';
import { isEmptyDecisionDiff } from '../sessionEventPresentation';
import type { SpineEvent, SpineFact, SpinePart } from '../sessionSpineTypes';
import { agentPartOfId } from './agentPartOfId';
import type { SpineContext } from './spineContext';
import { spineEventOf } from './spineEventOf';
import { spineTextOf } from './spineTextOf';

type Params = {
  readonly entries: ReadonlyArray<TimelineEventEntry>;
  readonly context: SpineContext;
};

export type SpineDecisions = Readonly<{
  laneEventsByRunId: ReadonlyMap<string, ReadonlyArray<SpineEvent>>;
  facts: ReadonlyArray<SpineFact>;
}>;

type Group = {
  readonly key: string;
  readonly entries: Array<TimelineEventEntry>;
};

type FinishParams = {
  readonly entry: TimelineEventEntry;
  readonly context: SpineContext;
};

type RequestIndexParams = {
  readonly runId: string;
  readonly entry: TimelineEventEntry;
  readonly context: SpineContext;
};

const RUN_FINISHED = 'the run finished';

const FINISH_WINDOW_MS = 10 * 60 * 1_000;

type DayKeyOfParams = {
  readonly at: string;
};

const dayKeyOf = ({ at }: DayKeyOfParams): string => new Date(at).toDateString();

type NewestOfParams = {
  readonly entries: ReadonlyArray<TimelineEventEntry>;
};

const newestOf = ({ entries }: NewestOfParams) =>
  entries.reduce((newest, entry) => (entry.at > newest.at ? entry : newest));

type TotalOfParams = {
  readonly entries: ReadonlyArray<TimelineEventEntry>;
};

const totalOf = ({ entries }: TotalOfParams): number => {
  const totals = entries.reduce<Record<string, number | undefined>>(
    (sum, entry) => addDecisionTotals({ totals: sum, payload: entry.event.payload }),
    {},
  );
  return Object.values(totals).reduce<number>((sum, value) => sum + (value ?? 0), 0);
};

type TimesWordOfParams = {
  readonly count: number;
};

const timesWordOf = ({ count }: TimesWordOfParams): string => {
  if (count === 1) {
    return '';
  }
  return count === 2 ? ' twice' : ` ${count} times`;
};

type GroupOfParams = {
  readonly groups: Map<string, Group>;
  readonly key: string;
};

const decisionGroupOf = ({ groups, key }: GroupOfParams): Group => {
  const known = groups.get(key);
  if (known !== undefined) {
    return known;
  }
  const created: Group = { key, entries: [] };
  groups.set(key, created);
  return created;
};

const finishedRunOf = ({ entry, context }: FinishParams): string | null => {
  const at = Date.parse(entry.at);
  let best: { runId: string; gap: number } | null = null;
  for (const [runId, lead] of context.leadByRunId) {
    const gap = Math.abs(at - lead.view.tree.updatedAt);
    if (gap <= FINISH_WINDOW_MS && (best === null || gap < best.gap)) {
      best = { runId, gap };
    }
  }
  return best === null ? null : best.runId;
};

const requestIndexOfEntry = ({ runId, entry, context }: RequestIndexParams) => {
  const lead = context.leadByRunId.get(runId);
  if (lead === undefined) {
    return null;
  }
  return requestIndexOf({
    boundaries: requestBoundariesOf({ messages: lead.view.readMessages }),
    at: Date.parse(entry.at),
  });
};

type FactOfParams = {
  readonly id: string;
  readonly parts: ReadonlyArray<SpinePart>;
  readonly entries: ReadonlyArray<TimelineEventEntry>;
  readonly details?: ReadonlyArray<string>;
};

const factOf = ({ id, parts, entries, details = [] }: FactOfParams): SpineFact => {
  const newest = newestOf({ entries });
  return {
    kind: 'fact',
    id,
    atMs: Date.parse(newest.at),
    parts,
    text: spineTextOf({ parts }),
    entry: newest,
    mountIds: [],
    details,
    isUnread: false,
  };
};

export const decisionsOf = ({ entries, context }: Params): SpineDecisions => {
  const laneEvents = new Map<string, Array<SpineEvent>>();
  const signed = new Map<string, Group>();
  const consolidated = new Map<string, Group>();
  const unsigned = new Map<string, Group>();
  const signedFacts = new Map<string, Group>();
  type PushLaneParams = {
    readonly runId: string;
    readonly event: SpineEvent;
  };

  const pushLane = ({ runId, event }: PushLaneParams) => {
    laneEvents.set(runId, [...(laneEvents.get(runId) ?? []), event]);
  };
  for (const entry of entries) {
    const payload = entry.event.payload;
    if (isEmptyDecisionDiff({ payload })) {
      continue;
    }
    const agentId = payload?.agentId;
    const day = dayKeyOf({ at: entry.at });
    if (agentId !== undefined) {
      const runId = context.runIdByAgentId.get(agentId);
      const lead = runId === undefined ? undefined : context.leadByRunId.get(runId);
      const requestIndex =
        runId === undefined || lead === undefined
          ? null
          : requestIndexOfEntry({ runId, entry, context });
      if (runId !== undefined) {
        decisionGroupOf({
          groups: signed,
          key: `${runId}|${agentId}|${requestIndex ?? 'x'}`,
        }).entries.push(entry);
        continue;
      }
      if (agentPartOfId({ agentId, context, isSubject: true }) !== null) {
        decisionGroupOf({ groups: signedFacts, key: `${day}|${agentId}` }).entries.push(entry);
        continue;
      }
    }
    if (payload?.consolidatedAfter === undefined) {
      decisionGroupOf({ groups: unsigned, key: day }).entries.push(entry);
      continue;
    }
    if (payload.consolidatedAfter === RUN_FINISHED) {
      const runId = finishedRunOf({ entry, context });
      if (runId !== null) {
        pushLane({
          runId,
          event: spineEventOf({
            id: `${runId}:decisions-finished:${entry.id}`,
            atMs: Date.parse(entry.at),
            parts: [{ kind: 'text', text: 'Context consolidated after the run finished' }],
            requestIndex: requestIndexOfEntry({ runId, entry, context }),
            open: { kind: 'entry', entry },
            openLabel: 'Open in Context',
          }),
        });
        continue;
      }
    }
    decisionGroupOf({ groups: consolidated, key: day }).entries.push(entry);
  }
  const facts: Array<SpineFact> = [];
  for (const group of signed.values()) {
    const [runId, agentId, requestKey] = group.key.split('|');
    const first = group.entries[0];
    const part =
      agentId === undefined ? null : agentPartOfId({ agentId, context, isSubject: true });
    if (runId === undefined || first === undefined || part === null) {
      continue;
    }
    const newest = newestOf({ entries: group.entries });
    pushLane({
      runId,
      event: spineEventOf({
        id: `${runId}:decisions:${group.key}`,
        atMs: Date.parse(newest.at),
        parts: [
          part,
          {
            kind: 'text',
            text: ` changed ${countNoun({ count: Math.max(1, totalOf({ entries: group.entries })), one: 'decision' })}`,
          },
        ],
        requestIndex: requestKey === 'x' || requestKey === undefined ? null : Number(requestKey),
        open: { kind: 'entry', entry: newest },
        openLabel: 'Open in Context',
      }),
    });
  }
  for (const group of signedFacts.values()) {
    const agentId = group.key.split('|')[1];
    const part =
      agentId === undefined ? null : agentPartOfId({ agentId, context, isSubject: true });
    if (part === null) {
      continue;
    }
    facts.push(
      factOf({
        id: `decisions:agent:${group.key}`,
        entries: group.entries,
        parts: [
          part,
          {
            kind: 'text',
            text: ` changed ${countNoun({ count: Math.max(1, totalOf({ entries: group.entries })), one: 'decision' })}`,
          },
        ],
      }),
    );
  }
  for (const group of consolidated.values()) {
    const reasons = group.entries.map((entry) => entry.event.payload?.consolidatedAfter ?? '');
    const count = group.entries.length;
    facts.push(
      factOf({
        id: `decisions:consolidated:${group.key}`,
        entries: group.entries,
        parts: [
          {
            kind: 'text',
            text:
              count === 1
                ? `Context consolidated after ${reasons[0] ?? ''}`
                : `Context consolidated ${count} times`,
          },
        ],
        details: count === 1 ? [] : reasons.map((reason) => `After ${reason}`),
      }),
    );
  }
  for (const group of unsigned.values()) {
    facts.push(
      factOf({
        id: `decisions:you:${group.key}`,
        entries: group.entries,
        parts: [
          {
            kind: 'text',
            text: `You changed decisions${timesWordOf({ count: group.entries.length })}`,
          },
        ],
      }),
    );
  }
  return { laneEventsByRunId: laneEvents, facts };
};
