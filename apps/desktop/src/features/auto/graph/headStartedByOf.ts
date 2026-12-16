import type { AgentId } from '@goodboy/types';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { addressLabelOf } from './addressLabelOf';
import type { RunGraph, RunGraphRow } from './runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
  readonly graph: RunGraph;
};

export type HeadStartedBy = Readonly<{
  text: string;
  targetAgentId: AgentId | null;
  runId: string | null;
}>;

type NumberParams = {
  readonly graph: RunGraph;
  readonly number: string;
};

const rowOfNumber = ({ graph, number }: NumberParams): RunGraphRow | null =>
  graph.rows.find((candidate) => candidate.number === number) ?? null;

const numberedLabelOf = ({ graph, number }: NumberParams): string => {
  const found = rowOfNumber({ graph, number });
  return found === null ? number : addressLabelOf({ noun: found.noun, number: found.number });
};

type SaidParams = {
  readonly row: RunGraphRow | null;
  readonly label: string;
};

const readSentenceOf = ({ row, label }: SaidParams): string => {
  const verdict = row?.story.verdict ?? null;
  if (verdict === 'not_ok') {
    return `after ${label} said not ok`;
  }
  if (verdict === 'ok') {
    return `after ${label} said ok`;
  }
  return `after ${label} reported`;
};

export const headStartedByOf = ({ row, graph }: Params): HeadStartedBy | null => {
  const { startedBy } = row.story;
  if (startedBy.source === 'adopted') {
    return null;
  }
  const clock = formatClock({ at: startedBy.atMs });
  const runId = startedBy.runId;
  const firstRead = startedBy.readResultNumbers[0] ?? null;
  const parent = startedBy.parentNumber;
  const targetNumber = firstRead ?? parent;
  const target = targetNumber === null ? null : rowOfNumber({ graph, number: targetNumber });
  const targetAgentId = target?.agentId ?? null;
  if (startedBy.source === 'answer') {
    return { text: 'from your answer', targetAgentId, runId };
  }
  if (startedBy.source === 'agent') {
    const helper = parent === null ? 'another agent' : numberedLabelOf({ graph, number: parent });
    return { text: `to help ${helper}`, targetAgentId, runId };
  }
  const phrases: Array<string> = [];
  if (firstRead !== null) {
    phrases.push(
      readSentenceOf({ row: target, label: numberedLabelOf({ graph, number: firstRead }) }),
    );
  }
  if (firstRead === null && startedBy.isAfterMessage) {
    phrases.push(`from your message at ${clock}`);
  }
  if (startedBy.replacesNumber !== null) {
    phrases.push(`replaces ${numberedLabelOf({ graph, number: startedBy.replacesNumber })}`);
  }
  return {
    text: phrases.length === 0 ? `the Lead at ${clock}` : phrases.join(', '),
    targetAgentId,
    runId,
  };
};
