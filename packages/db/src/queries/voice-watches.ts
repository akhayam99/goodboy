import type {
  VoiceFocusRef,
  VoiceHistoryArgs,
  VoiceHistoryArgValue,
  VoiceWatchCondition,
  VoiceWatchRecord,
  VoiceWatchState,
  VoiceWatchThen,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type VoiceWatchRow = {
  id: string;
  turn_id: string;
  workspace_id: string;
  condition: string;
  then_step: string | null;
  state: string;
  expires_at: number;
  created_at: number;
};

const STATES: ReadonlyArray<VoiceWatchState> = ['waiting', 'fired', 'stopped', 'expired'];

const KEPT_PER_WORKSPACE = 100;

type TextParams = {
  readonly text: string;
};

type RecordValueParams = {
  readonly value: unknown;
};

const refOf = ({ value }: RecordValueParams): VoiceFocusRef | null => {
  if (
    !isJsonRecord(value) ||
    typeof value.kind !== 'string' ||
    typeof value.id !== 'string' ||
    typeof value.label !== 'string'
  ) {
    return null;
  }
  return { kind: value.kind, id: value.id, label: value.label };
};

const conditionOf = ({ text }: TextParams): VoiceWatchCondition | null => {
  const record = parseJsonColumn<Readonly<Record<string, unknown>> | null>({
    value: text,
    isValid: isJsonRecord,
    fallback: null,
  });
  const ref = refOf({ value: record?.ref });
  if (record === null || ref === null || typeof record.kind !== 'string') {
    return null;
  }
  return {
    kind: record.kind,
    ref,
    expectedSha: typeof record.expectedSha === 'string' ? record.expectedSha : null,
  };
};

const argValueOf = ({ value }: RecordValueParams): VoiceHistoryArgValue | null => {
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  if (!isJsonRecord(value) || typeof value.repo !== 'string' || typeof value.number !== 'number') {
    return null;
  }
  return { repo: value.repo, number: value.number };
};

const argsOf = ({ value }: RecordValueParams): VoiceHistoryArgs | null => {
  if (!isJsonRecord(value)) {
    return null;
  }
  const args: Record<string, VoiceHistoryArgValue> = {};
  for (const [name, entry] of Object.entries(value)) {
    const arg = argValueOf({ value: entry });
    if (arg === null) {
      return null;
    }
    args[name] = arg;
  }
  return args;
};

type NullableTextParams = {
  readonly text: string | null;
};

const thenOf = ({ text }: NullableTextParams): VoiceWatchThen | null => {
  if (text === null) {
    return null;
  }
  const record = parseJsonColumn<Readonly<Record<string, unknown>> | null>({
    value: text,
    isValid: isJsonRecord,
    fallback: null,
  });
  const args = argsOf({ value: record?.args });
  if (record === null || typeof record.commandId !== 'string' || args === null) {
    return null;
  }
  return { commandId: record.commandId, args };
};

type RowParams = {
  readonly row: VoiceWatchRow;
};

const watchRecordOf = ({ row }: RowParams): VoiceWatchRecord | null => {
  const state = STATES.find((candidate) => candidate === row.state);
  const condition = conditionOf({ text: row.condition });
  if (state === undefined || condition === null) {
    return null;
  }
  return {
    id: row.id,
    turnId: row.turn_id,
    workspaceId: row.workspace_id,
    condition,
    thenStep: thenOf({ text: row.then_step }),
    state,
    expiresAt: new Date(row.expires_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString(),
  };
};

type WorkspaceParams = {
  readonly db: Database;
  readonly workspaceId: string;
};

type RecordParams = {
  readonly db: Database;
  readonly record: VoiceWatchRecord;
};

type StateParams = {
  readonly db: Database;
  readonly id: string;
  readonly from: VoiceWatchState;
  readonly to: VoiceWatchState;
};

export const listVoiceWatches = async ({
  db,
  workspaceId,
}: WorkspaceParams): Promise<ReadonlyArray<VoiceWatchRecord>> => {
  const rows = await db.select<VoiceWatchRow>(
    'SELECT * FROM voice_watches WHERE workspace_id = ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [workspaceId, KEPT_PER_WORKSPACE],
  );
  return rows.flatMap((row) => {
    const record = watchRecordOf({ row });
    return record === null ? [] : [record];
  });
};

type WaitingParams = {
  readonly db: Database;
};

export const listWaitingVoiceWatches = async ({
  db,
}: WaitingParams): Promise<ReadonlyArray<VoiceWatchRecord>> => {
  const rows = await db.select<VoiceWatchRow>(
    "SELECT * FROM voice_watches WHERE state = 'waiting' ORDER BY created_at DESC, id DESC",
  );
  return rows.flatMap((row) => {
    const record = watchRecordOf({ row });
    return record === null ? [] : [record];
  });
};

export const saveVoiceWatch = async ({ db, record }: RecordParams): Promise<void> => {
  await db.execute(
    `INSERT INTO voice_watches (id, turn_id, workspace_id, condition, then_step, state, expires_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
    [
      record.id,
      record.turnId,
      record.workspaceId,
      JSON.stringify(record.condition),
      record.thenStep === null ? null : JSON.stringify(record.thenStep),
      record.state,
      Date.parse(record.expiresAt),
      Date.parse(record.createdAt),
      Date.now(),
    ],
  );
  await db.execute(
    `DELETE FROM voice_watches WHERE workspace_id = ? AND state != 'waiting' AND id NOT IN (
       SELECT id FROM voice_watches WHERE workspace_id = ? ORDER BY created_at DESC, id DESC LIMIT ?
     )`,
    [record.workspaceId, record.workspaceId, KEPT_PER_WORKSPACE],
  );
};

export const moveVoiceWatch = async ({ db, id, from, to }: StateParams): Promise<boolean> => {
  const result = await db.execute(
    'UPDATE voice_watches SET state = ?, updated_at = ? WHERE id = ? AND state = ?',
    [to, Date.now(), id, from],
  );
  return result.rowsAffected > 0;
};
