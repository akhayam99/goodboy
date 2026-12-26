import type { PendingTurnEventInsert } from '@goodboy/db';
import type { AgentId, IsoDateTime, ProviderRunId } from '@goodboy/types';
import { saveTurnEvents } from './saveTurnEvents';
import { turnEventLosses } from './turnEventLosses';

const TEXT_HOLD_MS = 250;

let pendingTurnEventInserts: PendingTurnEventInsert[] = [];
let turnEventFlushScheduled = false;
let isSaving = false;
let lastTurnEventBatch: Promise<void> = Promise.resolve();
const heldText = new Map<AgentId, PendingTurnEventInsert>();
let heldTextTimer: ReturnType<typeof setTimeout> | null = null;

type SavePendingParams = {
  readonly hasWaited: boolean;
};

const savePendingInserts = async ({ hasWaited }: SavePendingParams): Promise<void> => {
  const rows = pendingTurnEventInserts;
  if (rows.length === 0) {
    return;
  }
  pendingTurnEventInserts = [];
  isSaving = true;
  const result = await saveTurnEvents({ rows, hasWaited }).finally(() => {
    isSaving = false;
  });
  turnEventLosses.settle({ result });
};

function scheduleTurnEventFlush(): void {
  if (turnEventFlushScheduled) {
    return;
  }
  turnEventFlushScheduled = true;
  queueMicrotask(() => {
    turnEventFlushScheduled = false;
    const hasWaited = isSaving;
    lastTurnEventBatch = lastTurnEventBatch.then(() => savePendingInserts({ hasWaited }));
  });
}

type ReleaseParams = {
  readonly agentId: AgentId;
};

const releaseHeldText = ({ agentId }: ReleaseParams): void => {
  const held = heldText.get(agentId);
  if (held === undefined) {
    return;
  }
  heldText.delete(agentId);
  pendingTurnEventInserts.push(held);
};

const releaseAllHeldText = (): void => {
  if (heldTextTimer !== null) {
    clearTimeout(heldTextTimer);
    heldTextTimer = null;
  }
  for (const agentId of [...heldText.keys()]) {
    releaseHeldText({ agentId });
  }
  scheduleTurnEventFlush();
};

type HoldParams = {
  readonly insert: PendingTurnEventInsert;
  readonly runId: ProviderRunId;
  readonly delta: string;
  readonly at: IsoDateTime;
};

const holdText = ({ insert, runId, delta, at }: HoldParams): string => {
  const held = heldText.get(insert.agentId);
  if (held !== undefined && held.event.kind === 'assistant_text' && held.event.runId === runId) {
    heldText.set(insert.agentId, {
      ...held,
      event: { ...held.event, delta: `${held.event.delta}${delta}` },
    });
    return held.id;
  }
  releaseHeldText({ agentId: insert.agentId });
  heldText.set(insert.agentId, { ...insert, event: { kind: 'assistant_text', runId, delta, at } });
  heldTextTimer ??= setTimeout(releaseAllHeldText, TEXT_HOLD_MS);
  return insert.id;
};

export const turnEventsSaved = async (): Promise<void> => {
  releaseAllHeldText();
  await Promise.resolve();
  await lastTurnEventBatch;
};

export const queueTurnEventInsert = (insert: PendingTurnEventInsert): string => {
  const { event } = insert;
  if (event.kind === 'assistant_text' && event.isPartial === true) {
    return holdText({ insert, runId: event.runId, delta: event.delta, at: event.at });
  }
  releaseHeldText({ agentId: insert.agentId });
  pendingTurnEventInserts.push(insert);
  scheduleTurnEventFlush();
  return insert.id;
};
