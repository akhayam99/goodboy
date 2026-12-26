import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { publishRowsOf, type PublishRow } from './publishRowsOf';
import { traceSegmentsOf } from './trace/traceSegmentsOf';
import { turnAgentsOf } from './turnAgentsOf';

type Params = {
  readonly view: AutoTreeView;
};

const groupKeysOf = ({ view }: Params): ReadonlyMap<string, string> =>
  new Map([
    ...turnAgentsOf({ view }).flatMap((turn) =>
      turn.delegations.map((delegation) => [delegation.id, `turn:${turn.key}`] as const),
    ),
    ...traceSegmentsOf({ view }).flatMap((segment, index) =>
      [...segment.delegationIds].map((id) => [id, `trace:${index}`] as const),
    ),
  ]);

export const waitingPushesOf = ({ view }: Params): ReadonlyArray<ReadonlyArray<PublishRow>> => {
  const waiting = publishRowsOf({ delegations: view.delegations }).filter(
    (row) => row.line.state === 'awaiting_confirm',
  );
  if (waiting.length < 2) {
    return waiting.map((row) => [row]);
  }
  const groups = groupKeysOf({ view });
  const cards = new Map<string, ReadonlyArray<PublishRow>>();
  for (const row of waiting) {
    const key = `${groups.get(row.delegationId) ?? row.delegationId}:${row.isForce}`;
    cards.set(key, [...(cards.get(key) ?? []), row]);
  }
  return [...cards.values()];
};
