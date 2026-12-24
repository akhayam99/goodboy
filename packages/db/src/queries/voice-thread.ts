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

type StoredParams = {
  readonly stored: VoiceThreadRecord | null;
};

type SaveParams = {
  readonly db: Database;
  readonly id: string;
  readonly change: (params: StoredParams) => VoiceThreadRecord | null;
};

type WriteParams = {
  readonly db: Database;
  readonly row: VoiceThreadRow | null;
  readonly record: VoiceThreadRecord;
};

const SAVE_TRIES = 4;
const CHANGED_ELSEWHERE = 'The conversation changed in another window while it was saved.';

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

const writeThread = async ({ db, row, record }: WriteParams): Promise<boolean> => {
  const next = [
    Date.parse(record.lastAt),
    record.summary,
    JSON.stringify(record.focus),
    JSON.stringify(record.turns),
  ];
  if (row === null) {
    const made = await db.execute(
      `INSERT INTO voice_threads (id, workspace_id, created_at, updated_at, summary, focus, turns)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      [record.id, record.workspaceId, Date.parse(record.startedAt), ...next],
    );
    return made.rowsAffected > 0;
  }
  const swapped = await db.execute(
    `UPDATE voice_threads SET updated_at = ?, summary = ?, focus = ?, turns = ?
     WHERE id = ? AND updated_at = ? AND summary = ? AND focus = ? AND turns = ?`,
    [...next, row.id, row.updated_at, row.summary, row.focus, row.turns],
  );
  return swapped.rowsAffected > 0;
};

export const saveVoiceThread = async ({
  db,
  id,
  change,
}: SaveParams): Promise<VoiceThreadRecord | null> => {
  for (let attempt = 0; attempt < SAVE_TRIES; attempt += 1) {
    const rows = await db.select<VoiceThreadRow>('SELECT * FROM voice_threads WHERE id = ?', [id]);
    const row = rows[0] ?? null;
    const record = change({ stored: row === null ? null : threadRecordOf({ row }) });
    if (record === null) {
      return null;
    }
    if (await writeThread({ db, row, record })) {
      await db.execute(
        `DELETE FROM voice_threads WHERE workspace_id = ? AND id NOT IN (
           SELECT id FROM voice_threads WHERE workspace_id = ? ORDER BY updated_at DESC, id DESC LIMIT ?
         )`,
        [record.workspaceId, record.workspaceId, KEPT_PER_WORKSPACE],
      );
      return record;
    }
  }
  throw new Error(CHANGED_ELSEWHERE);
};
