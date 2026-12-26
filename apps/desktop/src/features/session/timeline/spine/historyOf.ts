import type { SessionEvent } from '@goodboy/types';
import type { TimelineEventEntry } from '../buildTimelineGroups';
import { historyBatchByEventIdOf } from '../historyBatchesOf';
import {
  historyBatchBaseOf,
  historyBatchFactsOf,
  historyBatchSubOf,
  historyBatchTitleOf,
} from '../historyBatchText';
import type { SpineEvent, SpineFact } from '../sessionSpineTypes';
import { agentPartOfId } from './agentPartOfId';
import { factOf } from './factOf';
import type { SpineContext } from './spineContext';
import { spineEventOf } from './spineEventOf';
import { spineTextOf } from './spineTextOf';
import { timelineEntrySegmentsOf } from '../timelineEntrySegmentsOf';

type Params = {
  readonly entries: ReadonlyArray<TimelineEventEntry>;
  readonly events: ReadonlyArray<SessionEvent>;
  readonly context: SpineContext;
};

export type SpineHistory = Readonly<{
  laneEventsByRunId: ReadonlyMap<string, ReadonlyArray<SpineEvent>>;
  facts: ReadonlyArray<SpineFact>;
}>;

export const historyOf = ({ entries, events, context }: Params): SpineHistory => {
  const lane = new Map<string, Array<SpineEvent>>();
  const loose: Array<TimelineEventEntry> = [];
  for (const entry of entries) {
    const agentId = entry.event.payload?.agentId;
    const runId = agentId === undefined ? undefined : context.runIdByAgentId.get(agentId);
    const part =
      agentId === undefined ? null : agentPartOfId({ agentId, context, isSubject: true });
    if (runId === undefined || part === null) {
      loose.push(entry);
      continue;
    }
    const label = spineTextOf({
      parts: timelineEntrySegmentsOf({ entry }).map((segment) => ({
        kind: 'text',
        text: segment.text,
      })),
    });
    lane.set(runId, [
      ...(lane.get(runId) ?? []),
      spineEventOf({
        id: `${runId}:${entry.id}`,
        atMs: Date.parse(entry.at),
        tone: entry.event.kind === 'history_stopped' ? 'warn' : 'neutral',
        parts: [part, { kind: 'text', text: `: ${label}` }],
        open: { kind: 'entry', entry },
        openLabel: null,
        result: 'history',
      }),
    ]);
  }
  const batchByEventId = historyBatchByEventIdOf({ events: loose.map((entry) => entry.event) });
  const looseEvents = loose.map((entry) => entry.event);
  const folded = new Set<string>();
  const facts: Array<SpineFact> = [];
  for (const entry of loose) {
    const batch = batchByEventId.get(entry.event.id);
    if (batch === undefined) {
      facts.push(factOf({ entry, context }));
      continue;
    }
    if (folded.has(batch.key)) {
      continue;
    }
    folded.add(batch.key);
    const newest = batch.events[batch.events.length - 1] ?? entry.event;
    const batchFacts = historyBatchFactsOf({ branches: batch.branches });
    const title = historyBatchTitleOf({
      origin: batch.origin,
      facts: batchFacts,
      base: historyBatchBaseOf({ batch, events: [...looseEvents, ...events] }),
    });
    const sub = historyBatchSubOf({ origin: batch.origin, facts: batchFacts });
    const batchEntry: TimelineEventEntry = {
      ...entry,
      id: batch.entryId,
      at: newest.createdAt,
      event: newest,
      historyBatch: { key: batch.key, title, sub, events: batch.events },
    };
    facts.push({
      ...factOf({ entry: batchEntry, context }),
      id: batch.entryId,
      parts: [{ kind: 'text', text: title }],
      text: title,
      details: [
        sub,
        ...batch.branches.map((branch) =>
          [branch.projectName, branch.branch].filter((part) => part !== null).join(' '),
        ),
      ],
    });
  }
  return { laneEventsByRunId: lane, facts };
};
