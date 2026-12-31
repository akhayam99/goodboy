import type { AgentId } from '@goodboy/types';
import { nowIso } from '../project-mounts/nowIso';
import type { SendTurnInput } from '../turn/types';
import { persistAgentQueue, readAgentQueue, writeAgentQueue } from './queueStore';
import { MESSAGE_NOT_SAVED } from './messageNotSaved';
import { NOT_STARTED } from './notStarted';
import { QUEUE_DELIVERY_PREFIX } from './QUEUE_DELIVERY_PREFIX';
import { ReportedError } from '../notifications/reportedError';
import type { AgentQueuedTurn, GetFn, SetFn } from './types';

type TurnParams = Readonly<{
  set: SetFn;
  get: GetFn;
  agentId: AgentId;
  input: SendTurnInput;
}>;

type HoldParams = TurnParams & Readonly<{ folderName: string | null }>;

type CloseParams = TurnParams & Readonly<{ failure: string | null }>;

type InputParams = Readonly<{ input: SendTurnInput }>;

const rowIdOf = ({ input }: InputParams): string | null =>
  input.deliveryId?.startsWith(QUEUE_DELIVERY_PREFIX) === true
    ? input.deliveryId.slice(QUEUE_DELIVERY_PREFIX.length)
    : null;

type RowParams = Omit<TurnParams, 'set' | 'get'> & Readonly<{ id: string }>;

const kickoffRowOf = ({ agentId, input, id }: RowParams) =>
  ({
    id,
    agentId,
    content: input.content,
    attachments: [],
    override: input.override,
    status: 'sending',
    isDirect: true,
    isKickoff: true,
    createdAt: nowIso({}),
    ...(input.ownText !== undefined && { ownText: input.ownText }),
  }) satisfies AgentQueuedTurn;

const hold = async ({ set, get, agentId, input, folderName }: HoldParams): Promise<void> => {
  const id = rowIdOf({ input });
  if (id === null) {
    return;
  }
  const waitingFor = folderName ?? 'the folder';
  const queue = readAgentQueue({ get, agentId });
  writeAgentQueue({
    set,
    agentId,
    queue: queue.some((row) => row.id === id)
      ? queue.map((row) => (row.id === id ? { ...row, waitingFor } : row))
      : [{ ...kickoffRowOf({ agentId, input, id }), waitingFor }, ...queue],
  });
  const isSaved = await persistAgentQueue({ get, agentId });
  if (!isSaved) {
    throw new ReportedError(MESSAGE_NOT_SAVED);
  }
};

const isInChat = ({ get, agentId, input }: Omit<TurnParams, 'set'>): boolean =>
  (get().transcripts[agentId] ?? []).some(
    (event) => event.kind === 'user_text' && event.deliveryId === input.deliveryId,
  );

const showInChat = ({ set, get, agentId, input }: TurnParams): void => {
  const id = rowIdOf({ input });
  const queue = readAgentQueue({ get, agentId });
  if (!queue.some((row) => row.id === id && row.isKickoff === true)) {
    return;
  }
  writeAgentQueue({
    set,
    agentId,
    queue: queue.map((row) => (row.id === id ? { ...row, isTextShown: true } : row)),
  });
};

const close = async ({ set, get, agentId, input, failure }: CloseParams): Promise<void> => {
  const id = rowIdOf({ input });
  if (id === null) {
    return;
  }
  const queue = readAgentQueue({ get, agentId });
  const row = queue.find((candidate) => candidate.id === id);
  if (row !== undefined && row.isKickoff !== true) {
    return;
  }
  const isWritten = isInChat({ get, agentId, input });
  if (row === undefined && (failure === null || isWritten)) {
    return;
  }
  const rest = queue.filter((candidate) => candidate.id !== id);
  const kept: AgentQueuedTurn = {
    ...(row ?? kickoffRowOf({ agentId, input, id })),
    status: 'queued',
    isTextShown: false,
    isKickoff: false,
    waitingFor: undefined,
    hold: { reason: failure ?? NOT_STARTED },
  };
  writeAgentQueue({ set, agentId, queue: isWritten ? rest : [kept, ...rest] });
  await persistAgentQueue({ get, agentId });
};

export const waitingTurnRow = { hold, showInChat, close };
