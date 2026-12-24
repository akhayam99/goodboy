import type { VoiceFocusRef, VoiceThreadRecord, VoiceTurn, VoiceTurnAsked } from '@goodboy/types';
import type { Database } from '../client';
import { isJsonArray, isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type VoiceThreadRow = {
  id: string;
  workspace_id: string;
  created_at: number;
  updated_at: number;
  summary: string;
  focus: string;
  turns: string;
};

const KEPT_PER_WORKSPACE = 20;

type TextParams = {
  readonly text: string;
};

const jsonListOf = ({ text }: TextParams): ReadonlyArray<unknown> =>
  parseJsonColumn<ReadonlyArray<unknown>>({ value: text, isValid: isJsonArray, fallback: [] });

type EntriesParams = {
  readonly entries: ReadonlyArray<unknown>;
};

const refsOfEntries = ({ entries }: EntriesParams): ReadonlyArray<VoiceFocusRef> =>
  entries.flatMap((entry) => {
    if (!isJsonRecord(entry)) {
      return [];
    }
    const { kind, id, label } = entry;
    if (typeof kind !== 'string' || typeof id !== 'string' || typeof label !== 'string') {
      return [];
    }
    return [{ kind, id, label }];
  });

const focusRefsOf = ({ text }: TextParams): ReadonlyArray<VoiceFocusRef> =>
  refsOfEntries({ entries: jsonListOf({ text }) });

type ValueParams = {
  readonly value: unknown;
};

const textLinesOf = ({ value }: ValueParams): ReadonlyArray<string> | null =>
  isJsonArray(value) ? value.filter((line): line is string => typeof line === 'string') : null;

const turnAskedOf = ({ value }: ValueParams): VoiceTurnAsked | null => {
  if (!isJsonRecord(value) || typeof value.question !== 'string') {
    return null;
  }
  return {
    question: value.question,
    options: textLinesOf({ value: value.options }) ?? [],
    picked: typeof value.picked === 'string' ? value.picked : null,
  };
};

const turnsOf = ({ text }: TextParams): ReadonlyArray<VoiceTurn> =>
  jsonListOf({ text }).flatMap((entry) => {
    if (!isJsonRecord(entry)) {
      return [];
    }
    const { id, said, headline, outcome, at } = entry;
    if (
      typeof id !== 'string' ||
      typeof said !== 'string' ||
      typeof headline !== 'string' ||
      typeof outcome !== 'string' ||
      typeof at !== 'string'
    ) {
      return [];
    }
    const steps = textLinesOf({ value: entry.steps });
    const reads = textLinesOf({ value: entry.reads });
    const asked = turnAskedOf({ value: entry.asked });
    const tools = textLinesOf({ value: entry.tools });
    return [
      {
        id,
        said,
        headline,
        outcome,
        at,
        ...(steps === null ? {} : { steps }),
        ...(reads === null ? {} : { reads }),
        ...(typeof entry.answer === 'string' ? { answer: entry.answer } : {}),
        ...(asked === null ? {} : { asked }),
        ...(entry.isTainted === true ? { isTainted: true } : {}),
        ...(isJsonArray(entry.rows) ? { rows: refsOfEntries({ entries: entry.rows }) } : {}),
        ...(tools === null ? {} : { tools }),
      },
    ];
  });

type RowParams = {
  readonly row: VoiceThreadRow;
};

const threadRecordOf = ({ row }: RowParams): VoiceThreadRecord => ({
  id: row.id,
  workspaceId: row.workspace_id,
  startedAt: new Date(row.created_at).toISOString(),
  lastAt: new Date(row.updated_at).toISOString(),
  summary: row.summary,
  focus: focusRefsOf({ text: row.focus }),
  turns: turnsOf({ text: row.turns }),
});

type WorkspaceParams = {
  readonly db: Database;
  readonly workspaceId: string;
};

type RecordParams = {
  readonly db: Database;
  readonly record: VoiceThreadRecord;
};

export const listVoiceThreads = async ({
  db,
  workspaceId,
}: WorkspaceParams): Promise<ReadonlyArray<VoiceThreadRecord>> => {
  const rows = await db.select<VoiceThreadRow>(
    'SELECT * FROM voice_threads WHERE workspace_id = ? ORDER BY updated_at DESC, id DESC LIMIT ?',
    [workspaceId, KEPT_PER_WORKSPACE],
  );
  return rows.map((row) => threadRecordOf({ row }));
};

export const saveVoiceThread = async ({ db, record }: RecordParams): Promise<void> => {
  await db.execute(
    `INSERT INTO voice_threads (id, workspace_id, created_at, updated_at, summary, focus, turns)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       updated_at = excluded.updated_at,
       summary = excluded.summary,
       focus = excluded.focus,
       turns = excluded.turns`,
    [
      record.id,
      record.workspaceId,
      Date.parse(record.startedAt),
      Date.parse(record.lastAt),
      record.summary,
      JSON.stringify(record.focus),
      JSON.stringify(record.turns),
    ],
  );
  await db.execute(
    `DELETE FROM voice_threads WHERE workspace_id = ? AND id NOT IN (
       SELECT id FROM voice_threads WHERE workspace_id = ? ORDER BY updated_at DESC, id DESC LIMIT ?
     )`,
    [record.workspaceId, record.workspaceId, KEPT_PER_WORKSPACE],
  );
};
