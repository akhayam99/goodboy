import { CHECK_STATE } from '../notifications/errorRecovery';
import {
  listAgentQueuedMessages,
  saveAgentQueuedMessages,
  type AgentQueuedMessageRecord,
} from '@goodboy/db';
import {
  PROVIDER_IDS,
  type AgentId,
  type SessionId,
  type TurnProviderOverride,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { createKeyedQueue } from '../../../shared/utils/keyedQueue';
import type { AgentQueuedTurn, GetFn, QueuedAttachment, SetFn } from './types';
import { isRecord } from '@goodboy/types/helpers';

const EMPTY: ReadonlyArray<AgentQueuedTurn> = [];

type AgentParams = Readonly<{
  get: GetFn;
  agentId: AgentId;
}>;

export const readAgentQueue = ({ get, agentId }: AgentParams): ReadonlyArray<AgentQueuedTurn> =>
  get().agentQueue[agentId] ?? EMPTY;

type WriteParams = Readonly<{
  set: SetFn;
  agentId: AgentId;
  queue: ReadonlyArray<AgentQueuedTurn>;
}>;

export const writeAgentQueue = ({ set, agentId, queue }: WriteParams): void => {
  set((state) => {
    if (queue.length > 0) {
      return { agentQueue: { ...state.agentQueue, [agentId]: queue } };
    }
    if (!(agentId in state.agentQueue)) {
      return state;
    }
    const next = { ...state.agentQueue };
    delete next[agentId];
    return { agentQueue: next };
  });
};

const holdReasonOf = ({ hold, waitingFor }: AgentQueuedTurn): string | null => {
  if (hold !== undefined) {
    return hold.reason;
  }
  return waitingFor === undefined ? null : `The app closed while this waited for ${waitingFor}.`;
};

const toRecord = (turn: AgentQueuedTurn): AgentQueuedMessageRecord => ({
  id: turn.id,
  agentId: turn.agentId,
  content: turn.content,
  attachments: turn.attachments,
  override: turn.override ?? null,
  createdAt: turn.createdAt,
  holdReason: holdReasonOf(turn),
  writtenTexts: turn.writtenTexts ?? 0,
  sourceThreadId: turn.sourceThreadId ?? null,
  ownText: turn.ownText ?? null,
});

const persistQueue = createKeyedQueue();

const savedRows = new Map<AgentId, ReadonlyMap<string, string | null>>();

type SavedParams = Readonly<{
  agentId: AgentId;
  ids: ReadonlyArray<string>;
}>;

export const rememberSavedQueue = ({ agentId, ids }: SavedParams): void => {
  savedRows.set(
    agentId,
    new Map([...(savedRows.get(agentId) ?? []), ...ids.map((id): [string, null] => [id, null])]),
  );
};

type SaveParams = Readonly<{
  agentId: AgentId;
  messages: ReadonlyArray<AgentQueuedMessageRecord>;
}>;

const saveQueue = async ({ agentId, messages }: SaveParams): Promise<void> => {
  const saved = savedRows.get(agentId) ?? new Map<string, string | null>();
  const rows = new Map(
    messages.map((message, position) => [message.id, JSON.stringify({ message, position })]),
  );
  const removedIds = [...saved.keys()].filter((id) => !rows.has(id));
  const savedIds = [...rows.keys()].filter((id) => saved.has(id));
  const unchangedIds = savedIds.filter((id) => saved.get(id) === rows.get(id));
  await saveAgentQueuedMessages({
    db: tauriDatabase,
    agentId,
    messages,
    removedIds,
    savedIds,
    unchangedIds,
  });
  savedRows.set(agentId, rows);
};

const sessionOfAgent = ({ get, agentId }: AgentParams): SessionId | undefined => {
  for (const runs of Object.values(get().sessionPhaseRuns)) {
    const found = runs.find((agent) => agent.id === agentId);
    if (found !== undefined) {
      return found.sessionId;
    }
  }
  return undefined;
};

export const persistAgentQueue = async ({ get, agentId }: AgentParams): Promise<boolean> => {
  try {
    await persistQueue.run({
      key: agentId,
      task: () => saveQueue({ agentId, messages: readAgentQueue({ get, agentId }).map(toRecord) }),
    });
    return true;
  } catch (error) {
    const sessionId = sessionOfAgent({ get, agentId });
    void get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't save the message queue",
      error,
      ...(sessionId !== undefined && { sessionId }),
      coalesceKey: `agent-queue-save:${agentId}`,
    });
    return false;
  }
};

const toAttachment = (value: unknown): QueuedAttachment | null => {
  if (!isRecord(value)) {
    return null;
  }
  const { id, fileName, mimeType, dataUrl, relPath } = value;
  if (
    typeof id !== 'string' ||
    typeof fileName !== 'string' ||
    typeof mimeType !== 'string' ||
    typeof dataUrl !== 'string'
  ) {
    return null;
  }
  return { id, fileName, mimeType, dataUrl, relPath: typeof relPath === 'string' ? relPath : null };
};

const toOverride = (
  value: Readonly<Record<string, unknown>> | null,
): TurnProviderOverride | undefined => {
  if (value === null || !PROVIDER_IDS.some((id) => id === value.providerId)) {
    return undefined;
  }
  return value as TurnProviderOverride;
};

const fromQueuedRecord = (record: AgentQueuedMessageRecord): AgentQueuedTurn => ({
  id: record.id,
  agentId: record.agentId,
  content: record.content,
  attachments: record.attachments.flatMap((entry) => {
    const attachment = toAttachment(entry);
    return attachment === null ? [] : [attachment];
  }),
  override: toOverride(record.override),
  status: 'queued',
  createdAt: record.createdAt,
  ...(record.holdReason != null && { hold: { reason: record.holdReason } }),
  ...((record.writtenTexts ?? 0) > 0 && { writtenTexts: record.writtenTexts }),
  ...(record.sourceThreadId != null && { sourceThreadId: record.sourceThreadId }),
  ...(record.ownText != null && { ownText: record.ownText }),
});

export const readPersistedQueues = async (
  agentIds: ReadonlyArray<AgentId>,
): Promise<ReadonlyMap<AgentId, ReadonlyArray<AgentQueuedTurn>>> => {
  const records = await listAgentQueuedMessages(tauriDatabase, agentIds).catch(() => []);
  const grouped = new Map<AgentId, ReadonlyArray<AgentQueuedTurn>>();
  for (const record of records) {
    grouped.set(record.agentId, [...(grouped.get(record.agentId) ?? []), fromQueuedRecord(record)]);
  }
  return grouped;
};
