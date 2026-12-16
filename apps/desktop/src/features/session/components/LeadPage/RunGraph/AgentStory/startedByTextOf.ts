import { formatClock } from '../../../../../../shared/utils/time/formatClock';
import type { RunGraph, RunGraphRow } from '../../../../../auto/graph/runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
  readonly graph: RunGraph;
};

export type StartedByText = Readonly<{
  text: string;
  targetKey: string | null;
  targetLabel: string | null;
}>;

type LabelParams = {
  readonly graph: RunGraph;
  readonly number: string;
};

const rowOfNumber = ({ graph, number }: LabelParams): RunGraphRow | null =>
  graph.rows.find((candidate) => candidate.number === number) ?? null;

const numberedNounOf = ({ graph, number }: LabelParams): string => {
  const found = rowOfNumber({ graph, number });
  return found === null ? number : `${found.noun} ${number}`;
};

type JoinParams = {
  readonly parts: ReadonlyArray<string>;
};

const joinOf = ({ parts }: JoinParams): string => {
  if (parts.length < 2) {
    return parts.join('');
  }
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
};

export const startedByTextOf = ({ row, graph }: Params): StartedByText | null => {
  const { startedBy } = row.story;
  if (startedBy.source === 'adopted') {
    return null;
  }
  const clock = formatClock({ at: startedBy.atMs });
  const read = startedBy.readResultNumbers.map((number) => numberedNounOf({ graph, number }));
  const parent = startedBy.parentNumber;
  const targetNumber = startedBy.readResultNumbers[0] ?? parent;
  const target = targetNumber === null ? null : rowOfNumber({ graph, number: targetNumber });
  const targetKey = target?.key ?? null;
  const targetLabel = target === null ? null : `Show ${target.noun} ${target.number}`;
  if (startedBy.source === 'answer') {
    return { text: 'Your answer to a question', targetKey, targetLabel };
  }
  if (startedBy.source === 'agent') {
    const helper =
      parent === null ? 'An agent' : `The ${numberedNounOf({ graph, number: parent })}`;
    return { text: `${helper}, to help it`, targetKey, targetLabel };
  }
  const tails: Array<string> = [];
  if (read.length > 0) {
    tails.push(`after it read the ${joinOf({ parts: read })}`);
  }
  if (read.length === 0 && startedBy.isAfterMessage) {
    tails.push('after your message');
  }
  if (startedBy.replacesNumber !== null) {
    tails.push(`to replace the ${numberedNounOf({ graph, number: startedBy.replacesNumber })}`);
  }
  const tail = tails.length === 0 ? '' : `, ${tails.join(', ')}`;
  return { text: `The Lead at ${clock}${tail}`, targetKey, targetLabel };
};
