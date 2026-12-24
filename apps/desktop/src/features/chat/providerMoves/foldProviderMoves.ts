import type { FailoverCause } from '@goodboy/core/auto';
import type { ProviderId, ProviderRunId, StoppedProcess } from '@goodboy/types';
import type { ExecutedAgentRouting } from '../../../store/slices/turn/executedAgentRouting';
import { providerIdOf } from '../../../shared/utils/providerIdOf';
import type { TranscriptItem } from '../utils/transcript-items';
import { providerRefusalOf } from './providerRefusalOf';

export type MoveTarget = Readonly<{ provider: ProviderId; model: string | null }>;

type Params = {
  readonly items: ReadonlyArray<TranscriptItem>;
  readonly runHistory: ReadonlyArray<ProviderRunId>;
  readonly routings: Readonly<Record<ProviderRunId, ExecutedAgentRouting>>;
  readonly movedTo: MoveTarget | null;
};

type TakenOverParams = Omit<Params, 'items'> & {
  readonly runId: ProviderRunId;
  readonly from: ProviderId;
  readonly cause: FailoverCause;
  readonly refusedRunIds: ReadonlySet<ProviderRunId>;
};

type TakenOver = Readonly<{ to: ProviderId | null; model: string | null }>;

const takenOverOf = ({
  runId,
  from,
  cause,
  refusedRunIds,
  runHistory,
  routings,
  movedTo,
}: TakenOverParams): TakenOver | null => {
  const at = runHistory.lastIndexOf(runId);
  for (const laterId of at < 0 ? [] : runHistory.slice(at + 1)) {
    const later = routings[laterId];
    const provider = later === undefined ? null : providerIdOf({ value: later.provider });
    if (later === undefined || provider === null) {
      continue;
    }
    if (provider !== from) {
      return { to: provider, model: later.model.trim() === '' ? null : later.model };
    }
    if (!refusedRunIds.has(laterId)) {
      return cause === 'authentication' ? { to: null, model: null } : null;
    }
  }
  return movedTo === null || movedTo.provider === from
    ? null
    : { to: movedTo.provider, model: movedTo.model };
};

export const foldProviderMoves = ({
  items,
  runHistory,
  routings,
  movedTo,
}: Params): ReadonlyArray<TranscriptItem> => {
  const moves = new Map<string, Extract<TranscriptItem, { kind: 'provider_moved' }>>();
  const foldedKeys = new Set<string>();
  const refusedRunIds = new Set(
    items.flatMap((item) => providerRefusalOf({ item, routings })?.runId ?? []),
  );
  items.forEach((item, index) => {
    const refusal = providerRefusalOf({ item, routings });
    if (refusal === null) {
      return;
    }
    const { runId, from, cause, detail } = refusal;
    const takenOver = takenOverOf({
      runId,
      from,
      cause,
      refusedRunIds,
      runHistory,
      routings,
      movedTo,
    });
    if (takenOver === null) {
      return;
    }
    const stoppedItems = items.filter(
      (candidate) => candidate.kind === 'processes_stopped' && candidate.runId === runId,
    );
    const note = items[index + 1];
    for (const stoppedItem of stoppedItems) {
      foldedKeys.add(stoppedItem.key);
    }
    if (note?.kind === 'decision_note' && note.runId === runId) {
      foldedKeys.add(note.key);
    }
    moves.set(item.key, {
      kind: 'provider_moved',
      key: item.key,
      runId,
      from,
      cause,
      ...takenOver,
      detail,
      stopped: stoppedItems.flatMap((candidate): ReadonlyArray<StoppedProcess> =>
        candidate.kind === 'processes_stopped' ? candidate.stopped : [],
      ),
    });
  });
  if (moves.size === 0) {
    return items;
  }
  return items
    .filter((item) => !foldedKeys.has(item.key))
    .map((item) => moves.get(item.key) ?? item);
};
