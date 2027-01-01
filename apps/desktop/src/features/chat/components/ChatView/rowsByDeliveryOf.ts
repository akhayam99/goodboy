import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import type { ConversationRow } from '../../utils/conversationRows';
import type { TranscriptItem } from '../../utils/transcript-items';

type Params = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly insertions?: ReadonlyArray<Pick<TranscriptInsertion, 'keptEchoIds'>>;
};

type RowParams = {
  readonly row: ConversationRow;
};

type Delivery = Readonly<{
  key: string;
  index: number;
  text: string;
  outboxIds: ReadonlyArray<string> | undefined;
}>;

type DeliveryOfParams = {
  readonly echo: EchoItem;
  readonly index: number;
  readonly deliveries: ReadonlyArray<Delivery>;
  readonly byOutboxId: ReadonlyMap<string, Delivery>;
};

type EchoItem = Extract<TranscriptItem, { readonly kind: 'user_text' }>;

const echoOf = ({ row }: RowParams): EchoItem | null =>
  row.kind === 'item' && row.item.kind === 'user_text' && row.item.isOperatorEcho === true
    ? row.item
    : null;

const deliveriesOf = ({ rows }: Pick<Params, 'rows'>): ReadonlyArray<Delivery> =>
  rows.flatMap((row, index) =>
    row.kind === 'item' && row.item.kind === 'auto_delivery'
      ? [{ key: row.key, index, text: row.item.text, outboxIds: row.item.outboxIds }]
      : [],
  );

type ByOutboxIdParams = Pick<DeliveryOfParams, 'deliveries'>;

const byOutboxIdOf = ({ deliveries }: ByOutboxIdParams): ReadonlyMap<string, Delivery> => {
  const found = new Map<string, Delivery>();
  for (const delivery of deliveries) {
    for (const outboxId of delivery.outboxIds ?? []) {
      if (!found.has(outboxId)) {
        found.set(outboxId, delivery);
      }
    }
  }
  return found;
};

const deliveryOf = ({
  echo,
  index,
  deliveries,
  byOutboxId,
}: DeliveryOfParams): Delivery | undefined => {
  if (echo.outboxId !== undefined) {
    return byOutboxId.get(echo.outboxId);
  }
  if (echo.text === '') {
    return undefined;
  }
  return deliveries.find(
    (delivery) =>
      delivery.index > index &&
      delivery.outboxIds === undefined &&
      delivery.text.includes(echo.text),
  );
};

const repeatsMarkedOf = ({ rows }: Pick<Params, 'rows'>): ReadonlyArray<ConversationRow> => {
  let isFirstDelivery = true;
  return rows.map((row) => {
    if (row.kind !== 'item' || row.item.kind !== 'auto_delivery') {
      return row;
    }
    if (isFirstDelivery) {
      isFirstDelivery = false;
      return row;
    }
    return { ...row, item: { ...row.item, isRepeat: true } };
  });
};

export const rowsByDeliveryOf = ({
  rows,
  insertions = [],
}: Params): ReadonlyArray<ConversationRow> => {
  const keptEchoIds = new Set(insertions.flatMap((insertion) => insertion.keptEchoIds ?? []));
  const movedBefore = new Map<string, ConversationRow[]>();
  const movedKeys = new Set<string>();
  const unreadKeys = new Set<string>();
  const deliveries = deliveriesOf({ rows });
  const byOutboxId = byOutboxIdOf({ deliveries });
  rows.forEach((row, index) => {
    const echo = echoOf({ row });
    if (echo === null) {
      return;
    }
    const delivery = deliveryOf({ echo, index, deliveries, byOutboxId });
    if (delivery !== undefined) {
      movedKeys.add(row.key);
      movedBefore.set(delivery.key, [...(movedBefore.get(delivery.key) ?? []), row]);
      return;
    }
    if (echo.outboxId !== undefined && !keptEchoIds.has(echo.outboxId)) {
      unreadKeys.add(row.key);
    }
  });
  const placed = rows.flatMap((row) => {
    if (movedKeys.has(row.key) || unreadKeys.has(row.key)) {
      return [];
    }
    return [...(movedBefore.get(row.key) ?? []), row];
  });
  return repeatsMarkedOf({ rows: placed });
};
