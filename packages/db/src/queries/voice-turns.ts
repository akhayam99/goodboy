import type {
  VoiceFocusRef,
  VoiceHistoryArgs,
  VoiceHistoryArgValue,
  VoiceHistoryInverse,
  VoiceHistorySource,
  VoiceHistoryStatus,
  VoiceHistoryStep,
  VoiceHistoryStepStatus,
  VoiceHistoryTouched,
  VoiceTurnItem,
  VoiceTurnOrigin,
  VoiceTurnPlace,
  VoiceTurnRecord,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonArray, isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type VoiceTurnRow = {
  id: string;
  thread_id: string | null;
  workspace_id: string | null;
  origin: string;
  source: string;
  said: string;
  languages: string;
  place: string;
  status: string;
  outcome: string;
  is_tainted: number;
  steps: string;
  items: string;
  created_at: number;
};

const ORIGINS: ReadonlyArray<VoiceTurnOrigin> = ['user', 'watch'];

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

const KEPT_PER_WORKSPACE = 1000;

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
    ...(typeof record.askedText === 'string' ? { askedText: record.askedText } : {}),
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

type JsonListParams = {
  readonly text: string;
};

const jsonListOf = ({ text }: JsonListParams): ReadonlyArray<unknown> =>
  parseJsonColumn<ReadonlyArray<unknown>>({ value: text, isValid: isJsonArray, fallback: [] });

const refOf = ({ value }: ValueParams): VoiceFocusRef | null => {
  const record = jsonRecordOf({ value });
  if (
    record === null ||
    typeof record.kind !== 'string' ||
    typeof record.id !== 'string' ||
    typeof record.label !== 'string'
  ) {
    return null;
  }
  return { kind: record.kind, id: record.id, label: record.label };
};

const refsOf = ({ value }: ValueParams): ReadonlyArray<VoiceFocusRef> =>
  (Array.isArray(value) ? value : []).flatMap((entry: unknown) => {
    const ref = refOf({ value: entry });
    return ref === null ? [] : [ref];
  });

const itemOf = ({ value }: ValueParams): VoiceTurnItem | null => {
  const record = jsonRecordOf({ value });
  if (record === null) {
    return null;
  }
  if (
    record.kind === 'read' &&
    typeof record.tool === 'string' &&
    typeof record.label === 'string' &&
    typeof record.concluded === 'string'
  ) {
    return {
      kind: 'read',
      tool: record.tool,
      label: record.label,
      concluded: record.concluded,
      isUntrusted: record.isUntrusted === true,
    };
  }
  if (record.kind === 'action' && typeof record.stepIndex === 'number') {
    return { kind: 'action', stepIndex: record.stepIndex };
  }
  if (
    record.kind === 'choice' &&
    typeof record.question === 'string' &&
    Array.isArray(record.options)
  ) {
    return {
      kind: 'choice',
      question: record.question,
      options: record.options.filter((option: unknown) => typeof option === 'string'),
      picked: typeof record.picked === 'number' ? record.picked : null,
      ...(typeof record.askedAt === 'number' ? { askedAt: record.askedAt } : {}),
      ...(Array.isArray(record.steps)
        ? { steps: record.steps.map((entry: unknown) => inverseOf({ value: entry })) }
        : {}),
    };
  }
  if (record.kind === 'answer' && typeof record.markdown === 'string') {
    return {
      kind: 'answer',
      markdown: record.markdown,
      refs: refsOf({ value: record.refs }),
      asOf: typeof record.asOf === 'string' ? record.asOf : null,
    };
  }
  if (record.kind === 'end' && typeof record.text === 'string') {
    return {
      kind: 'end',
      text: record.text,
      ...(record.isStopped === true && { isStopped: true }),
    };
  }
  if (record.kind === 'standIn' && typeof record.text === 'string') {
    return { kind: 'standIn', text: record.text };
  }
  if (record.kind === 'consent' && typeof record.read === 'string') {
    return {
      kind: 'consent',
      read: record.read,
      providers: Array.isArray(record.providers)
        ? record.providers.filter((name: unknown) => typeof name === 'string')
        : [],
      ...(record.isOpenMic === true && { isOpenMic: true }),
    };
  }
  if (record.kind === 'heard' && typeof record.raw === 'string') {
    return { kind: 'heard', raw: record.raw };
  }
  return null;
};

const itemsOf = ({ text }: JsonListParams): ReadonlyArray<VoiceTurnItem> =>
  jsonListOf({ text }).flatMap((entry) => {
    const item = itemOf({ value: entry });
    return item === null ? [] : [item];
  });

const languagesOf = ({ text }: JsonListParams): ReadonlyArray<string> =>
  jsonListOf({ text }).filter((entry): entry is string => typeof entry === 'string');

const turnPlaceOf = ({ text }: JsonListParams): VoiceTurnPlace => {
  const record = jsonRecordOf({
    value: parseJsonColumn<unknown>({ value: text, isValid: isJsonRecord, fallback: null }),
  });
  return {
    label: typeof record?.label === 'string' ? record.label : '',
    refs: refsOf({ value: record?.refs }),
  };
};

type ToRecordParams = {
  readonly row: VoiceTurnRow;
};

const turnRecordOf = ({ row }: ToRecordParams): VoiceTurnRecord | null => {
  const source = SOURCES.find((candidate) => candidate === row.source);
  const status = STATUSES.find((candidate) => candidate === row.status);
  const origin = ORIGINS.find((candidate) => candidate === row.origin);
  if (source === undefined || status === undefined || origin === undefined) {
    return null;
  }
  return {
    id: row.id,
    threadId: row.thread_id,
    workspaceId: row.workspace_id,
    origin,
    source,
    said: row.said,
    languages: languagesOf({ text: row.languages }),
    place: turnPlaceOf({ text: row.place }),
    status,
    outcome: row.outcome,
    isTainted: row.is_tainted === 1,
    steps: historyStepsOf({ text: row.steps }),
    items: itemsOf({ text: row.items }),
    createdAt: new Date(row.created_at).toISOString(),
  };
};

type DbParams = {
  readonly db: Database;
};

type ListParams = DbParams & {
  readonly workspaceId: string | null;
};

type RecordParams = DbParams & {
  readonly record: VoiceTurnRecord;
};

export const listVoiceTurns = async ({
  db,
  workspaceId,
}: ListParams): Promise<ReadonlyArray<VoiceTurnRecord>> => {
  const rows = await db.select<VoiceTurnRow>(
    'SELECT * FROM voice_turns WHERE workspace_id IS ? ORDER BY created_at DESC, id DESC LIMIT ?',
    [workspaceId, KEPT_PER_WORKSPACE],
  );
  return rows.flatMap((row) => {
    const record = turnRecordOf({ row });
    return record === null ? [] : [record];
  });
};

export const saveVoiceTurn = async ({ db, record }: RecordParams): Promise<void> => {
  const now = Date.now();
  await db.execute(
    `INSERT INTO voice_turns (id, thread_id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       thread_id = COALESCE(excluded.thread_id, voice_turns.thread_id),
       workspace_id = COALESCE(excluded.workspace_id, voice_turns.workspace_id),
       said = excluded.said,
       place = excluded.place,
       status = excluded.status,
       outcome = excluded.outcome,
       is_tainted = MAX(voice_turns.is_tainted, excluded.is_tainted),
       steps = excluded.steps,
       items = excluded.items,
       updated_at = excluded.updated_at
     WHERE excluded.updated_at >= voice_turns.updated_at`,
    [
      record.id,
      record.threadId,
      record.workspaceId,
      record.origin,
      record.source,
      record.said,
      JSON.stringify(record.languages),
      JSON.stringify(record.place),
      record.status,
      record.outcome,
      record.isTainted ? 1 : 0,
      JSON.stringify(record.steps),
      JSON.stringify(record.items),
      Date.parse(record.createdAt),
      now,
    ],
  );
  await db.execute(
    `DELETE FROM voice_turns WHERE workspace_id IS ? AND id NOT IN (
       SELECT id FROM voice_turns WHERE workspace_id IS ? ORDER BY created_at DESC, id DESC LIMIT ?
     )`,
    [record.workspaceId, record.workspaceId, KEPT_PER_WORKSPACE],
  );
};

type StopRunningParams = DbParams & {
  readonly before: number;
};

export const stopRunningVoiceTurns = async ({ db, before }: StopRunningParams): Promise<void> => {
  await db.execute(
    `UPDATE voice_turns SET status = 'stopped', updated_at = ?
     WHERE status = 'running' AND updated_at < ?`,
    [Date.now(), before],
  );
};

type ClearParams = DbParams & {
  readonly workspaceId: string;
};

export const deleteVoiceTurnsOfWorkspace = async ({
  db,
  workspaceId,
}: ClearParams): Promise<void> => {
  await db.execute(`DELETE FROM voice_turns WHERE workspace_id = ? AND status != 'running'`, [
    workspaceId,
  ]);
};
