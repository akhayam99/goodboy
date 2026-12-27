import { addressLabelOf } from '../../../auto/graph/addressLabelOf';
import type { AgentEvent } from '../../../auto/graph/agentEventTypes';
import type { RunGraph } from '../../../auto/graph/runGraphTypes';
import type { SpineEvent, SpineOpen, SpinePart, SpineResult } from '../sessionSpineTypes';
import { spineEventOf } from './spineEventOf';

type Params = {
  readonly runId: string;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<AgentEvent>;
  readonly mountIdByAgentId: ReadonlyMap<string, string>;
};

type PartsParams = {
  readonly event: AgentEvent;
  readonly graph: RunGraph;
};

type OpenParams = {
  readonly event: AgentEvent;
};

type OpenFor = Readonly<{ open: SpineOpen | null; label: string | null }>;

const REQUEST_TEXT_LIMIT = 80;

const NO_OPEN: OpenFor = { open: null, label: null };

const OPEN_LABEL = {
  changed_files: 'Open in Changes',
  plan_written: 'Open plan',
  plan_approved: 'Open plan',
  report_written: 'Open report',
} as const;

const RESULT_OF: Readonly<Partial<Record<AgentEvent['kind'], SpineResult>>> = {
  changed_files: 'files',
  plan_written: 'plan',
  report_written: 'report',
  refused: 'refused',
};

const openOf = ({ event }: OpenParams): OpenFor => {
  const agentId = event.subjectAgentId;
  if (agentId === null) {
    return NO_OPEN;
  }
  if (
    event.kind === 'changed_files' ||
    event.kind === 'plan_written' ||
    event.kind === 'plan_approved' ||
    event.kind === 'report_written'
  ) {
    const label = OPEN_LABEL[event.kind];
    return { open: { kind: 'agent', agentId, label }, label };
  }
  return NO_OPEN;
};

const graphPartsOf = ({ event, graph }: PartsParams): ReadonlyArray<SpinePart> => {
  let isSubjectTaken = false;
  const parts = event.parts.map((part): SpinePart => {
    if (part.kind === 'text') {
      return part;
    }
    const isSubject = !isSubjectTaken;
    isSubjectTaken = true;
    return {
      kind: 'agent',
      label: addressLabelOf({ noun: part.noun, number: part.number }),
      role: part.rowKey === null ? 'lead' : (graph.rowByKey.get(part.rowKey)?.role ?? null),
      agentId: part.agentId,
      isSubject,
    };
  });
  if (event.detail?.kind === 'request') {
    const text = event.detail.text.trim().replace(/\s+/g, ' ');
    const shown =
      text.length > REQUEST_TEXT_LIMIT ? `${text.slice(0, REQUEST_TEXT_LIMIT)}...` : text;
    return [...parts.slice(0, -1), { kind: 'text', text: `You asked: ${shown}` }];
  }
  return parts;
};

export const graphEventsOf = ({
  runId,
  graph,
  events,
  mountIdByAgentId,
}: Params): ReadonlyArray<SpineEvent> =>
  events.map((event) => {
    const { open, label } = openOf({ event });
    const agentIds = [
      ...(event.subjectAgentId === null ? [] : [event.subjectAgentId]),
      ...event.otherAgentIds,
    ];
    return spineEventOf({
      id: `${runId}:${event.key}`,
      atMs: event.atMs,
      tone: event.tone,
      parts: graphPartsOf({ event, graph }),
      extraAgentIds: agentIds,
      mountIds: [...new Set(agentIds.flatMap((id) => mountIdByAgentId.get(id) ?? []))],
      requestIndex: event.requestIndex,
      open,
      openLabel: label,
      isAsk: event.kind === 'asked_you',
      result: RESULT_OF[event.kind] ?? null,
    });
  });
