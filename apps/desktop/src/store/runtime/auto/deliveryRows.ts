import { AUTO_NOTED_CODE, isRefusalPayload, storedDeliveryOf } from '@goodboy/core/auto';
import type { AutoOutboxKind, AutoOutboxRow, AutoPhase } from '@goodboy/db';

const KIND_RANK: Readonly<Record<AutoOutboxKind, number>> = {
  results: 0,
  question: 1,
  refusal: 2,
  user: 3,
};

type RiderParams = {
  readonly row: AutoOutboxRow;
};

const isRiderOnly = ({ row }: RiderParams): boolean =>
  row.kind === 'refusal' &&
  isRefusalPayload(row.payload) &&
  (row.payload.code === AUTO_NOTED_CODE || row.payload.isPartial === true);

type KindAllowedParams = {
  readonly phase: AutoPhase;
  readonly kind: AutoOutboxKind;
  readonly isIdle: boolean;
  readonly isAtOnce: boolean;
};

const isKindAllowed = ({ phase, kind, isIdle, isAtOnce }: KindAllowedParams): boolean => {
  switch (phase) {
    case 'answering':
    case 'merging':
    case 'blocked':
    case 'done':
      return true;
    case 'waiting':
      return (
        kind === 'question' ||
        ((isIdle || isAtOnce) && kind === 'user') ||
        (isIdle && kind === 'refusal')
      );
    case 'finished':
      return kind === 'user';
    case 'deciding':
    case 'delegating':
    case 'stopping':
    case 'stopped':
      return false;
    default: {
      const unreachable: never = phase;
      return unreachable;
    }
  }
};

export type ChooseDeliveryRowsParams = Readonly<{
  phase: AutoPhase;
  generation: number;
  pending: ReadonlyArray<AutoOutboxRow>;
  isIdle?: boolean;
  isAtOnce?: boolean;
  sendNowId?: string | null;
}>;

export const chooseDeliveryRows = ({
  phase,
  generation,
  pending,
  isIdle = false,
  isAtOnce = false,
  sendNowId = null,
}: ChooseDeliveryRowsParams): ReadonlyArray<AutoOutboxRow> => {
  if (sendNowId !== null && phase === 'waiting') {
    return pending.filter(
      (row) => String(row.id) === sendNowId && row.kind === 'user' && row.generation === generation,
    );
  }
  const eligible = pending
    .filter(
      (row) =>
        row.generation === generation &&
        !isRiderOnly({ row }) &&
        isKindAllowed({ phase, kind: row.kind, isIdle, isAtOnce }),
    )
    .sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.createdAt - b.createdAt);
  const primary = eligible[0];
  if (primary === undefined) {
    return [];
  }
  const riders = pending
    .filter(
      (row) =>
        row.kind === 'refusal' &&
        row.generation === generation &&
        !eligible.includes(row) &&
        (phase === 'waiting' ||
          (isRiderOnly({ row }) && isKindAllowed({ phase, kind: 'refusal', isIdle, isAtOnce }))),
    )
    .sort((a, b) => a.createdAt - b.createdAt);
  const fresh =
    phase === 'waiting' && !(isAtOnce && primary.kind === 'user')
      ? [primary, ...riders]
      : [...eligible, ...riders];
  const stored = storedDeliveryOf({ value: primary.payload });
  if (stored === null) {
    return fresh;
  }
  const byId = new Map(pending.map((row) => [String(row.id), row]));
  const same = stored.rowIds.map((id) => byId.get(id));
  if (same.every((row) => row !== undefined)) {
    return same.flatMap((row) => (row === undefined ? [] : [row]));
  }
  return fresh;
};
