import { useMemo, useRef } from 'react';
import { brandId, type AgentId, type IsoDateTime, type SessionId } from '@goodboy/types';
import { leadTaskInsertionOf } from '../leadTaskInsertionOf';
import { lastLeadKeysOf } from '../lastLeadKeysOf';
import { placedRowsOf } from '../placedRowsOf';
import { useAppStore } from '../../../../../store';
import { takenTurnsOf } from '../../../../auto/chat/takenTurnsOf';
import type { AgentQueuedTurn } from '../../../../../store/slices/agentQueue/types';
import type { ConversationRow } from '../../../utils/conversationRows';
import type { TranscriptInsertion } from '../../../../../shared/types/transcriptInsertion';

type Params = {
  readonly sessionId: SessionId;
  readonly selectedAgentId: AgentId | null;
  readonly given: ReadonlyArray<ConversationRow>;
  readonly added: ReadonlyArray<TranscriptInsertion>;
};

type PlaceParams = {
  readonly rows: ReadonlyArray<ConversationRow>;
  readonly insertions: ReadonlyArray<TranscriptInsertion>;
};

type EchoedParams = {
  readonly rows: ReadonlyArray<ConversationRow>;
};

type RowParams = {
  readonly row: ConversationRow;
};

const isHumanRow = ({ row }: RowParams): boolean =>
  row.kind === 'item' && (row.item.kind === 'user_text' || row.item.kind === 'handoff');

type TakenParams = {
  readonly turn: AgentQueuedTurn;
};

const takenRowOf = ({ turn }: TakenParams): ConversationRow => {
  const key = `taken-echo-${turn.id}`;
  return {
    kind: 'item',
    key,
    item: { kind: 'user_text', key, text: turn.content, isOperatorEcho: true, at: turn.createdAt },
  };
};

const echoedOutboxIdsOf = ({ rows }: EchoedParams): ReadonlySet<string> =>
  new Set(
    rows.flatMap((row) =>
      row.kind === 'item' && row.item.kind === 'user_text' && row.item.outboxId !== undefined
        ? [row.item.outboxId]
        : [],
    ),
  );

export const usePlacedRows = ({
  sessionId,
  selectedAgentId,
  given,
  added: insertions,
}: Params): ReturnType<typeof placedRowsOf> => {
  const sessionViews = useAppStore((state) => state.autoTreeViews?.[sessionId]);
  const task = useAppStore((state) => state.sessionExternalTasks?.[sessionId]?.[0]);
  const queue = useAppStore((state) =>
    selectedAgentId === null ? undefined : state.agentQueue?.[selectedAgentId],
  );
  const shown = useRef<Set<string>>(new Set());
  return useMemo(() => {
    const place = ({ rows: all, insertions: added }: PlaceParams) => {
      const placed = placedRowsOf({ rows: all, insertions: added, shownKeys: shown.current });
      for (const key of lastLeadKeysOf({ rows: all })) {
        shown.current.add(key);
      }
      return placed;
    };
    const views = (sessionViews ?? []).filter((view) => view.tree.rootAgentId === selectedAgentId);
    const taken = views.flatMap((view) => takenTurnsOf({ queue: queue ?? [], view }));
    const rows =
      taken.length === 0 ? given : [...given, ...taken.map((turn) => takenRowOf({ turn }))];
    const claimed = views.flatMap((view) => view.claimedMessages ?? []);
    if (claimed.length === 0) {
      const isOpenedByTask =
        task !== undefined &&
        views.length > 0 &&
        views.every((view) => view.pendingMessages.length === 0) &&
        !rows.some((row) => isHumanRow({ row }));
      return place({
        rows,
        insertions: isOpenedByTask ? [...insertions, leadTaskInsertionOf({ task })] : insertions,
      });
    }
    const echoed = echoedOutboxIdsOf({ rows });
    const echoes: ConversationRow[] = claimed
      .filter(
        (message) =>
          !echoed.has(message.rowId) && (message.text.trim() !== '' || message.images.length > 0),
      )
      .map((message) => ({
        kind: 'item',
        key: `claimed-echo-${message.rowId}`,
        item: {
          kind: 'user_text',
          key: `claimed-echo-${message.rowId}`,
          text: message.text,
          ...(message.images.length > 0 && { attachments: message.images }),
          isOperatorEcho: true,
          outboxId: message.rowId,
          at: brandId<IsoDateTime>({ value: new Date(message.createdAt).toISOString() }),
        },
      }));
    return place({
      rows: [...rows, ...echoes],
      insertions: [
        ...insertions,
        {
          key: 'claimed-echoes',
          beforeMs: null,
          keptEchoIds: claimed.map((message) => message.rowId),
          node: null,
        },
      ],
    });
  }, [selectedAgentId, sessionViews, task, given, insertions, queue]);
};
