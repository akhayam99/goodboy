import { mockSceneIpc } from '../../mockSceneIpc';
import { payloadString } from '../../audit/ipcPayload';
import { WORKSPACE_ID } from '../../BoardScene';
import { sceneClock } from '../../../sceneClock';
import { dayStartOf } from '../../../../../../features/calendar/dayStartOf';

const ANCHOR = '2026-11-27T10:29:18.000Z';
const CLOCK = sceneClock({ anchor: ANCHOR });
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const NOW = CLOCK.ms({ at: ANCHOR });
const NEXT_DAY_START = dayStartOf({ at: NOW, dayOffset: 1 });

type TodayParams = {
  readonly afterMs: number;
  readonly marginMinutes: number;
};

const todayAt = ({ afterMs, marginMinutes }: TodayParams): number =>
  Math.min(NOW + afterMs, NEXT_DAY_START - marginMinutes * MINUTE_MS);

type Row = {
  readonly id: string;
  readonly workspace_id: string;
  readonly kind: string;
  readonly text: string;
  readonly body: string;
  readonly trigger_kind: string;
  readonly due_at: number | null;
  readonly offset_ms: number | null;
  readonly target_kind: string | null;
  readonly target_id: string | null;
  readonly meeting_id: string | null;
  readonly repo_path: string | null;
  readonly snoozed_until: number | null;
  readonly done_at: number | null;
  readonly created_at: number;
};

type RowParams = {
  readonly id: string;
  readonly kind: 'todo' | 'reminder' | 'note';
  readonly text: string;
  readonly dueAt: number | null;
  readonly doneAt?: string;
};

const rowOf = ({ id, kind, text, dueAt, doneAt }: RowParams): Row => ({
  id,
  workspace_id: WORKSPACE_ID,
  kind,
  text,
  body: '',
  trigger_kind: dueAt === null ? 'none' : 'time',
  due_at: dueAt,
  offset_ms: null,
  target_kind: null,
  target_id: null,
  meeting_id: null,
  repo_path: null,
  snoozed_until: null,
  done_at: doneAt === undefined ? null : CLOCK.ms({ at: doneAt }),
  created_at: CLOCK.ms({ at: '2026-11-26T16:00:00.000Z' }),
});

const ROWS: ReadonlyArray<Row> = [
  rowOf({
    id: 'scene-list-todo',
    kind: 'todo',
    text: 'Reply to Mara about the payments-api rollout',
    dueAt: todayAt({ afterMs: 29 * MINUTE_MS + 42_000, marginMinutes: 1 }),
  }),
  rowOf({
    id: 'scene-list-reminder',
    kind: 'reminder',
    text: 'Merge notify-relay #412',
    dueAt: todayAt({ afterMs: 19 * MINUTE_MS + 42_000, marginMinutes: 2 }),
  }),
  rowOf({
    id: 'scene-list-later',
    kind: 'todo',
    text: 'Review the ledger-core plan',
    dueAt: NEXT_DAY_START + 10 * HOUR_MS,
  }),
  rowOf({
    id: 'scene-list-note',
    kind: 'note',
    text: 'Dov wants the rollback steps posted in the channel',
    dueAt: null,
  }),
  rowOf({
    id: 'scene-list-done',
    kind: 'todo',
    text: 'Send Harborline the design crit notes',
    dueAt: null,
    doneAt: '2026-11-27T09:40:00.000Z',
  }),
];

export const installYourListScene = (): void => {
  mockSceneIpc((command, payload) => {
    if (command !== 'db_select') {
      return null;
    }
    const sql = (payloadString({ payload, key: 'sql' }) ?? '').replace(/\s+/g, ' ');
    if (sql.includes('FROM reminders')) {
      return ROWS;
    }
    return null;
  });
};
