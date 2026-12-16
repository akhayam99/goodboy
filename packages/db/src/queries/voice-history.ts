import type {
  VoiceHistoryArgs,
  VoiceHistoryArgValue,
  VoiceHistoryInverse,
  VoiceHistoryRecord,
  VoiceHistorySource,
  VoiceHistoryStatus,
  VoiceHistoryStep,
  VoiceHistoryStepStatus,
  VoiceHistoryTouched,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonArray, isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type VoiceHistoryRow = {
  id: string;
  said: string;
  language: string | null;
  source: string;
  outcome: string;
  status: string;
  steps: string;
  created_at: number;
};

const SOURCES: ReadonlyArray<VoiceHistorySource> = ['voice', 'typed'];

const STATUSES: ReadonlyArray<VoiceHistoryStatus> = [
  'running',
  'done',
  'failed',
  'cancelled',
  'undone',
  'stopped',
];

const STEP_STATUSES: ReadonlyArray<VoiceHistoryStepStatus> = [
  'waiting',
  'needs',
  'running',
  'done',
  'failed',
  'skipped',
  'undone',
];

const KEPT = 200;

type ValueParams = {
  readonly value: unknown;
};

const jsonRecordOf = ({ value }: ValueParams): Readonly<Record<string, unknown>> | null =>
  isJsonRecord(value) ? value : null;

const argValueOf = ({ value }: ValueParams): VoiceHistoryArgValue | null => {
  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }
  const record = jsonRecordOf({ value });
  if (record === null || typeof record.repo !== 'string' || typeof record.number !== 'number') {
    return null;
  }
  return { repo: record.repo, number: record.number };
};

const argsOf = ({ value }: ValueParams): VoiceHistoryArgs | null => {
  const record = jsonRecordOf({ value });
  if (record === null) {
    return null;
  }
  const args: Record<string, VoiceHistoryArgValue> = {};
  for (const [name, entry] of Object.entries(record)) {
    const arg = argValueOf({ value: entry });
    if (arg === null) {
      return null;
    }
    args[name] = arg;
  }
  return args;
};

const touchedOf = ({ value }: ValueParams): ReadonlyArray<VoiceHistoryTouched> =>
  (Array.isArray(value) ? value : []).flatMap((entry: unknown) => {
    const record = jsonRecordOf({ value: entry });
    if (record === null || typeof record.kind !== 'string' || typeof record.id !== 'string') {
      return [];
    }
    return [{ kind: record.kind, id: record.id }];
  });

const inverseOf = ({ value }: ValueParams): VoiceHistoryInverse | null => {
  const record = jsonRecordOf({ value });
  if (record === null || typeof record.commandId !== 'string') {
    return null;
  }
  const args = argsOf({ value: record.args });
  return args === null ? null : { commandId: record.commandId, args };
};

const historyStepOf = ({ value }: ValueParams): VoiceHistoryStep | null => {
  const record = jsonRecordOf({ value });
  if (record === null) {
    return null;
  }
  const status = STEP_STATUSES.find((candidate) => candidate === record.status);
  const { index, commandId, text, reason } = record;
  if (
    status === undefined ||
    typeof index !== 'number' ||
    typeof commandId !== 'string' ||
    typeof text !== 'string'
  ) {
    return null;
  }
  return {
    index,
    commandId,
    text,
    status,
    reason: typeof reason === 'string' ? reason : null,
    touched: touchedOf({ value: record.touched }),
    inverse: inverseOf({ value: record.inverse }),
    ...(typeof record.restoredText === 'string' ? { restoredText: record.restoredText } : {}),
    ...(typeof record.keptNoun === 'string' ? { keptNoun: record.keptNoun } : {}),
  };
};

type TextParams = {
  readonly text: string;
};

const historyStepsOf = ({ text }: TextParams): ReadonlyArray<VoiceHistoryStep> =>
  parseJsonColumn<ReadonlyArray<unknown>>({
    value: text,
    isValid: isJsonArray,
    fallback: [],
  }).flatMap((entry) => {
    const step = historyStepOf({ value: entry });
    return step === null ? [] : [step];
  });

type ToRecordParams = {
  readonly row: VoiceHistoryRow;
};

const historyRecordOf = ({ row }: ToRecordParams): VoiceHistoryRecord | null => {
  const source = SOURCES.find((candidate) => candidate === row.source);
  const status = STATUSES.find((candidate) => candidate === row.status);
  if (source === undefined || status === undefined) {
    return null;
  }
  return {
    id: row.id,
    said: row.said,
    language: row.language,
    source,
    outcome: row.outcome,
    status,
    steps: historyStepsOf({ text: row.steps }),
    createdAt: new Date(row.created_at).toISOString(),
  };
};

type DbParams = {
  readonly db: Database;
};

type RecordParams = DbParams & {
  readonly record: VoiceHistoryRecord;
};

export const listVoiceHistory = async ({
  db,
}: DbParams): Promise<ReadonlyArray<VoiceHistoryRecord>> => {
  const rows = await db.select<VoiceHistoryRow>(
    'SELECT * FROM voice_history ORDER BY created_at DESC, id DESC LIMIT ?',
    [KEPT],
  );
  return rows.flatMap((row) => {
    const record = historyRecordOf({ row });
    return record === null ? [] : [record];
  });
};

export const saveVoiceHistory = async ({ db, record }: RecordParams): Promise<void> => {
  const createdAt = Date.parse(record.createdAt);
  await db.execute(
    `INSERT INTO voice_history (id, said, language, source, outcome, status, steps, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       outcome = excluded.outcome,
       status = excluded.status,
       steps = excluded.steps,
       updated_at = excluded.updated_at`,
    [
      record.id,
      record.said,
      record.language,
      record.source,
      record.outcome,
      record.status,
      JSON.stringify(record.steps),
      createdAt,
      Date.now(),
    ],
  );
  await db.execute(
    `DELETE FROM voice_history WHERE id NOT IN (
       SELECT id FROM voice_history ORDER BY created_at DESC, id DESC LIMIT ?
     )`,
    [KEPT],
  );
};

export const stopRunningVoiceHistory = async ({ db }: DbParams): Promise<void> => {
  await db.execute(
    `UPDATE voice_history SET status = 'stopped', updated_at = ? WHERE status = 'running'`,
    [Date.now()],
  );
};
