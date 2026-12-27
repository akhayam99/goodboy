import { mockWindows } from '@tauri-apps/api/mocks';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { mockSceneIpc } from '../../mockSceneIpc';
import { payloadParams, payloadString } from '../../audit/ipcPayload';
import { WORKSPACE_ID } from '../../BoardScene';
import { dayStartOf } from '../../../../../../features/calendar/dayStartOf';

export type NotesSceneCase = 'day' | 'life' | 'empty' | 'elsewhere';

type CaseParams = {
  readonly kind: NotesSceneCase;
};

type RowParams = {
  readonly id: string;
  readonly workspaceId?: WorkspaceId;
  readonly text: string;
  readonly body?: string;
  readonly kind?: 'todo' | 'reminder' | 'note';
  readonly dueAt?: number;
  readonly trigger?: string;
  readonly doneAt?: number;
  readonly repeat?: string;
  readonly createdAt?: number;
};

type AtParams = {
  readonly days: number;
  readonly hour?: number;
};

export const OTHER_WORKSPACE_ID = brandId<WorkspaceId>({ value: 'scene-workspace-northwind' });

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const NOW = Date.now();
const TONIGHT = dayStartOf({ at: NOW, dayOffset: 1 }) - MINUTE_MS;

export const MISSED_NOTE_ID = 'scene-note-missed';

export const LONG_NOTE_ID = 'scene-note-long';

const at = ({ days, hour = 9 }: AtParams): number =>
  dayStartOf({ at: NOW, dayOffset: days }) + hour * HOUR_MS;

const rowOf = ({
  id,
  workspaceId = WORKSPACE_ID,
  text,
  body = '',
  kind = 'todo',
  dueAt,
  trigger = dueAt === undefined ? 'none' : 'time',
  doneAt,
  repeat,
  createdAt = NOW - 3 * HOUR_MS,
}: RowParams) => ({
  id,
  workspace_id: workspaceId,
  kind,
  text,
  body,
  trigger_kind: trigger,
  due_at: dueAt ?? null,
  offset_ms: null,
  target_kind: null,
  target_id: null,
  meeting_id: null,
  repo_path: null,
  snoozed_until: null,
  done_at: doneAt ?? null,
  repeat_rule: repeat ?? null,
  created_at: createdAt,
});

type Row = ReturnType<typeof rowOf>;

const DAY_ROWS: ReadonlyArray<Row> = [
  rowOf({
    id: 'scene-note-mara',
    kind: 'reminder',
    text: 'Reply to Mara about the payments-api rollout',
    dueAt: Math.min(NOW + 25 * MINUTE_MS, TONIGHT),
  }),
  rowOf({
    id: 'scene-note-merge',
    kind: 'reminder',
    text: 'Merge notify-relay #412 after the freeze',
    dueAt: Math.min(NOW + 80 * MINUTE_MS, TONIGHT),
  }),
  rowOf({
    id: 'scene-note-backup',
    kind: 'reminder',
    text: 'Check that the backup ran',
    dueAt: at({ days: 2 }),
    repeat: `week:${new Date(at({ days: 2 })).getDay()}@540`,
  }),
  rowOf({
    id: 'scene-note-domain',
    kind: 'reminder',
    text: 'Renew the domain of the status page',
    dueAt: at({ days: 40 }),
  }),
  rowOf({
    id: 'scene-note-green',
    kind: 'reminder',
    text: 'Per-tenant limits on the public API',
    trigger: 'ci_green',
  }),
  rowOf({
    id: 'scene-note-dov',
    kind: 'note',
    text: 'Dov wants the rollback steps posted in the channel before the next release, with the two commands and who may run them',
  }),
  rowOf({
    id: 'scene-note-ideas',
    text: 'Ideas for the empty state of the export page',
    body: 'A picture is too much\nOne sentence and the button\nMaybe show the last export instead',
    createdAt: NOW - 26 * HOUR_MS,
  }),
  rowOf({
    id: 'scene-note-robin',
    text: 'Ask Robin who owns the staging certificates',
    createdAt: NOW - 27 * HOUR_MS,
  }),
  rowOf({
    id: 'scene-note-label',
    text: 'The retry label in notify-relay says "waiting" also when it gave up',
    createdAt: NOW - 50 * HOUR_MS,
  }),
  rowOf({
    id: 'scene-note-review',
    text: 'Send Harborline the design review',
    doneAt: NOW - 5 * HOUR_MS,
  }),
  rowOf({ id: 'scene-note-call', text: 'Call the accountant', doneAt: NOW - 20 * HOUR_MS }),
];

const LONG_PARAGRAPHS: ReadonlyArray<string> = [
  'The export rounds every line, the ledger rounds the total once. With two currencies the two numbers differ by a few cents.',
  'Robin found the first case in the export of November, for a merchant that sells in euro and in Danish crowns.',
  'What we tried: rounding half to even in the export. It moves the difference, it does not remove it.',
  'Northwind reads the lines in two reports. If a line changes, their check goes red the same day. Ask them before we touch it.',
  'The finance team corrects the cents by hand on the first of the month. It takes them about an hour.',
  'Idea: a last line called rounding difference, only in the export, only when it is not zero.',
  'Open: from which month does it count? January is the easiest, because December is already closed for most of them.',
];

const LONG_BODY = LONG_PARAGRAPHS.flatMap((paragraph, group) => [
  paragraph,
  `Merchants to check after that, group ${group + 1}: ${Array.from(
    { length: 57 },
    (_, index) => `HB-${1200 + group * 40 + index}`,
  ).join(', ')}.`,
]).join('\n\n');

const LATE_TEXTS: ReadonlyArray<string> = [
  'Reply to the finance team about the November difference',
  'Update the runbook for the relay',
  'Tell Dov that the certificate was renewed',
  'Close the old branches of ledger-core',
  'Answer Mara on the rollout dates and say which merchants come first, which ones wait for January, and who writes to them',
];

const WORDS: ReadonlyArray<string> = [
  'Look at the webhook queue of',
  'Ask about the limits of',
  'Write down the steps for',
  'Remember the odd case in',
  'Compare the numbers of',
  'A better name for',
  'Why is it slow in',
  'Question for the review of',
];

const THINGS: ReadonlyArray<string> = [
  'the settlement export',
  'notify-relay',
  'the payout page',
  'ledger-core migrations',
  'the November report',
  'the retry job',
  'tenant limits',
  'the help center',
  'the fee table',
];

const LIFE_ROWS: ReadonlyArray<Row> = [
  rowOf({
    id: MISSED_NOTE_ID,
    kind: 'reminder',
    text: 'Send the invoice to Northwind',
    dueAt: at({ days: -22 }),
    repeat: `week:${new Date(at({ days: -22 })).getDay()}@540`,
  }),
  ...Array.from({ length: 10 }, (_, index) =>
    rowOf({
      id: `scene-note-late-${index}`,
      kind: 'reminder',
      text: LATE_TEXTS[index % LATE_TEXTS.length] ?? '',
      dueAt: at({ days: -1 - index * 2 }),
    }),
  ),
  ...DAY_ROWS,
  rowOf({
    id: LONG_NOTE_ID,
    text: 'Settlement rounding, everything we know so far',
    body: LONG_BODY,
    createdAt: NOW - HOUR_MS,
  }),
  rowOf({
    id: 'scene-note-word',
    text: 'reconcile_settlement_export_against_ledger_snapshot_multi_currency_rounding_difference_november_final_v2',
    createdAt: NOW - 90 * MINUTE_MS,
  }),
  rowOf({
    id: 'scene-note-arabic',
    text: 'مراجعة حدود المدفوعات لكل تاجر قبل الإطلاق',
    createdAt: NOW - 100 * MINUTE_MS,
  }),
  ...Array.from({ length: 182 }, (_, index) =>
    rowOf({
      id: `scene-note-many-${index}`,
      text: `${WORDS[index % WORDS.length]} ${THINGS[index % THINGS.length]}${
        index % 7 === 0 ? ', with the numbers of last month next to it' : ''
      }`,
      createdAt: NOW - (index + 60) * 9 * HOUR_MS,
    }),
  ),
];

const ELSEWHERE_ROWS: ReadonlyArray<Row> = [
  ...DAY_ROWS,
  rowOf({
    id: 'scene-note-late-here',
    kind: 'reminder',
    text: LATE_TEXTS[1] ?? '',
    dueAt: at({ days: -1 }),
  }),
  ...LATE_TEXTS.map((text, index) =>
    rowOf({
      id: `scene-note-there-${index}`,
      workspaceId: OTHER_WORKSPACE_ID,
      kind: 'reminder',
      text,
      dueAt: at({ days: -1 - index }),
    }),
  ),
  rowOf({
    id: 'scene-note-there-today',
    workspaceId: OTHER_WORKSPACE_ID,
    kind: 'reminder',
    text: 'Send Northwind the signed offer',
    dueAt: Math.min(NOW + 50 * MINUTE_MS, TONIGHT),
  }),
];

const ROWS: Readonly<Record<NotesSceneCase, ReadonlyArray<Row>>> = {
  day: DAY_ROWS,
  life: LIFE_ROWS,
  empty: [],
  elsewhere: ELSEWHERE_ROWS,
};

export const installNotesScene = ({ kind }: CaseParams): void => {
  mockWindows('main');
  mockSceneIpc((command, payload) => {
    if (command !== 'db_select') {
      return null;
    }
    const sql = payloadString({ payload, key: 'sql' }) ?? '';
    const [first] = payloadParams({ payload });
    return /FROM\s+reminders/.test(sql)
      ? ROWS[kind].filter((row) => row.workspace_id === first)
      : null;
  });
};
