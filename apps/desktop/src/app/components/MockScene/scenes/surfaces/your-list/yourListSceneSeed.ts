import { mockSceneIpc } from '../../mockSceneIpc';
import { payloadString } from '../../audit/ipcPayload';
import { WORKSPACE_ID } from '../../BoardScene';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });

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
  readonly dueAt: string | null;
  readonly doneAt?: string;
};

const rowOf = ({ id, kind, text, dueAt, doneAt }: RowParams): Row => ({
  id,
  workspace_id: WORKSPACE_ID,
  kind,
  text,
  body: '',
  trigger_kind: dueAt === null ? 'none' : 'time',
  due_at: dueAt === null ? null : CLOCK.ms({ at: dueAt }),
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
    dueAt: '2026-11-27T10:59:00.000Z',
  }),
  rowOf({
    id: 'scene-list-reminder',
    kind: 'reminder',
    text: 'Merge notify-relay #412',
    dueAt: '2026-11-27T10:49:00.000Z',
  }),
  rowOf({
    id: 'scene-list-later',
    kind: 'todo',
    text: 'Review the ledger-core plan',
    dueAt: '2026-11-28T10:00:00.000Z',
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
