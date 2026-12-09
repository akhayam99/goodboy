import { mockSceneIpc } from '../../mockSceneIpc';
import type { IpcHandler } from '../../sceneIpcAnswer';
import { payloadParams, payloadString } from '../../audit/ipcPayload';
import { WORKSPACE_ID } from '../../BoardScene';
import { sceneClock } from '../../../sceneClock';

const CLOCK = sceneClock({ anchor: '2026-11-27T10:29:18.000Z' });
const SOURCE_ID = 'scene-source-mac';
const MINUTE_MS = 60_000;

export const SYNC_ID = 'scene-meeting-northwind-sync';
const CRIT_ID = 'scene-meeting-harborline-crit';
const ONBOARDING_ID = 'scene-meeting-acme-onboarding';

type MeetingRow = {
  readonly id: string;
  readonly source_id: string;
  readonly event_uid: string;
  readonly occurrence_date: number;
  readonly title_snapshot: string;
  readonly start_at: number;
  readonly end_at: number;
  readonly created_at: number;
  readonly updated_at: number;
};

type MeetingParams = {
  readonly id: string;
  readonly title: string;
  readonly startAt: string;
  readonly minutes: number;
};

const meetingOf = ({ id, title, startAt, minutes }: MeetingParams): MeetingRow => {
  const start = CLOCK.ms({ at: startAt });
  return {
    id,
    source_id: SOURCE_ID,
    event_uid: `${id}@harborline`,
    occurrence_date: start,
    title_snapshot: title,
    start_at: start,
    end_at: start + minutes * MINUTE_MS,
    created_at: start,
    updated_at: start,
  };
};

const MEETINGS: ReadonlyArray<MeetingRow> = [
  meetingOf({
    id: SYNC_ID,
    title: 'Northwind sync: payments-api rollout',
    startAt: '2026-11-27T09:30:00.000Z',
    minutes: 41,
  }),
  meetingOf({
    id: CRIT_ID,
    title: 'Harborline design crit',
    startAt: '2026-11-26T14:00:00.000Z',
    minutes: 45,
  }),
  meetingOf({
    id: ONBOARDING_ID,
    title: 'Acme onboarding',
    startAt: '2026-11-25T11:00:00.000Z',
    minutes: 30,
  }),
];

type FactRow = {
  readonly meeting_id: string;
  readonly segment_count: number;
  readonly span_ms: number;
  readonly is_live: number;
};

const FACTS: ReadonlyArray<FactRow> = [
  {
    meeting_id: SYNC_ID,
    segment_count: 8,
    span_ms: 41 * MINUTE_MS,
    is_live: 0,
  },
  {
    meeting_id: ONBOARDING_ID,
    segment_count: 3,
    span_ms: 28 * MINUTE_MS,
    is_live: 0,
  },
];

type LineRow = {
  readonly id: string;
  readonly channel: string;
  readonly start_ms: number;
  readonly end_ms: number;
  readonly text: string;
  readonly speaker_key: string | null;
};

type LineParams = {
  readonly id: string;
  readonly channel: 'mic' | 'call';
  readonly minute: number;
  readonly speaker: string | null;
  readonly text: string;
};

const lineOf = ({ id, channel, minute, speaker, text }: LineParams): LineRow => ({
  id,
  channel,
  start_ms: minute * MINUTE_MS,
  end_ms: minute * MINUTE_MS + 20_000,
  text,
  speaker_key: speaker,
});

const SYNC_LINES: ReadonlyArray<LineRow> = [
  lineOf({
    id: 'scene-line-1',
    channel: 'call',
    minute: 0,
    speaker: 'a',
    text: 'The payments-api rollout is ready. Staging has run clean for two days.',
  }),
  lineOf({
    id: 'scene-line-2',
    channel: 'mic',
    minute: 1,
    speaker: null,
    text: 'Good. Who owns the cutover on Thursday?',
  }),
  lineOf({
    id: 'scene-line-3',
    channel: 'call',
    minute: 2,
    speaker: 'b',
    text: 'I can take the cutover. I need the notify-relay migration merged first.',
  }),
  lineOf({
    id: 'scene-line-4',
    channel: 'call',
    minute: 4,
    speaker: 'a',
    text: 'The migration is merged. Ana will confirm the ledger-core numbers by Wednesday.',
  }),
  lineOf({
    id: 'scene-line-5',
    channel: 'mic',
    minute: 6,
    speaker: null,
    text: 'Then we ship Thursday morning and keep the old path for one week.',
  }),
  lineOf({
    id: 'scene-line-6',
    channel: 'call',
    minute: 7,
    speaker: 'b',
    text: 'Agreed. I will post the rollback steps in the channel today.',
  }),
];

const ONBOARDING_LINES: ReadonlyArray<LineRow> = [
  lineOf({
    id: 'scene-line-9',
    channel: 'call',
    minute: 0,
    speaker: 'a',
    text: 'Welcome to Acme. We start with the repository tour.',
  }),
  lineOf({
    id: 'scene-line-10',
    channel: 'mic',
    minute: 3,
    speaker: null,
    text: 'Great, I will walk through the first task right after.',
  }),
];

type SpeakerRow = {
  readonly id: string;
  readonly meeting_id: string;
  readonly speaker_key: string;
  readonly name: string;
  readonly created_at: number;
  readonly updated_at: number;
};

type SpeakerParams = {
  readonly key: string;
  readonly name: string;
};

const speakerOf = ({ key, name }: SpeakerParams): SpeakerRow => ({
  id: `scene-speaker-${key}`,
  meeting_id: SYNC_ID,
  speaker_key: key,
  name,
  created_at: CLOCK.ms({ at: '2026-11-27T10:15:00.000Z' }),
  updated_at: CLOCK.ms({ at: '2026-11-27T10:15:00.000Z' }),
});

const SPEAKERS: ReadonlyArray<SpeakerRow> = [
  speakerOf({ key: 'a', name: 'Mara Acme' }),
  speakerOf({ key: 'b', name: 'Dov Cascadia' }),
];

const REPORT_ROW = {
  id: 'scene-report-sync',
  meeting_id: SYNC_ID,
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  words_sent: 96,
  summary:
    'The payments-api rollout is ready for Thursday. Dov owns the cutover once the notify-relay migration is merged, and the old path stays for one week.',
  decisions_json: JSON.stringify([
    'Ship the payments-api rollout on Thursday morning.',
    'Keep the old path for one week after the cutover.',
  ]),
  actions_json: JSON.stringify([
    { text: 'Confirm the ledger-core numbers', owner: 'Ana Harborline' },
    { text: 'Post the rollback steps in the channel', owner: 'Dov Cascadia' },
  ]),
  ask: 'Decisions, who owns what, and what is still open',
  sections: JSON.stringify([
    {
      kind: 'summary',
      text: 'The payments-api rollout is ready for Thursday. Dov owns the cutover once the notify-relay migration is merged, and the old path stays for one week.',
    },
    {
      kind: 'decisions',
      items: [
        { text: 'Ship the payments-api rollout on Thursday morning.', owner: null, when: null },
        { text: 'Keep the old path for one week after the cutover.', owner: null, when: null },
      ],
    },
    {
      kind: 'actions',
      items: [
        { text: 'Confirm the ledger-core numbers', owner: 'Ana Harborline' },
        { text: 'Post the rollback steps in the channel', owner: 'Dov Cascadia' },
      ],
    },
    { kind: 'open_questions', items: ['Who signs off the notify-relay migration?'] },
  ]),
  created_at: CLOCK.ms({ at: '2026-11-27T10:20:00.000Z' }),
  updated_at: CLOCK.ms({ at: '2026-11-27T10:20:00.000Z' }),
};

const REPORT_OF_ONBOARDING = {
  ...REPORT_ROW,
  id: 'scene-report-onboarding',
  meeting_id: ONBOARDING_ID,
  words_sent: 31,
  summary: 'Acme walked the new developer through the repository and the first task.',
  decisions_json: '[]',
  actions_json: '[]',
  ask: '',
  sections: '[]',
};

type NoteRow = {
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
  readonly meeting_id: string;
  readonly repo_path: string | null;
  readonly snoozed_until: number | null;
  readonly done_at: number | null;
  readonly created_at: number;
};

type NoteParams = {
  readonly id: string;
  readonly meetingId: string;
  readonly text: string;
  readonly at: string;
  readonly offsetMs: number;
};

const noteOf = ({ id, meetingId, text, at, offsetMs }: NoteParams): NoteRow => ({
  id,
  workspace_id: WORKSPACE_ID,
  kind: 'note',
  text,
  body: '',
  trigger_kind: 'none',
  due_at: null,
  offset_ms: offsetMs,
  target_kind: null,
  target_id: null,
  meeting_id: meetingId,
  repo_path: null,
  snoozed_until: null,
  done_at: null,
  created_at: CLOCK.ms({ at }),
});

const NOTES: ReadonlyArray<NoteRow> = [
  noteOf({
    id: 'scene-note-1',
    meetingId: SYNC_ID,
    text: 'Dov wants the migration merged before the cutover.',
    at: '2026-11-27T09:36:00.000Z',
    offsetMs: 6 * MINUTE_MS,
  }),
  noteOf({
    id: 'scene-note-2',
    meetingId: SYNC_ID,
    text: 'Ask Ana for the ledger-core numbers by Wednesday.',
    at: '2026-11-27T09:52:00.000Z',
    offsetMs: 22 * MINUTE_MS,
  }),
  noteOf({
    id: 'scene-note-3',
    meetingId: CRIT_ID,
    text: 'Tighten the empty state copy before the next crit.',
    at: '2026-11-26T14:20:00.000Z',
    offsetMs: 20 * MINUTE_MS,
  }),
];

type NoteCountRow = {
  readonly meeting_id: string;
  readonly note_count: number;
};

const NOTE_COUNTS: ReadonlyArray<NoteCountRow> = [
  { meeting_id: SYNC_ID, note_count: 2 },
  { meeting_id: CRIT_ID, note_count: 1 },
];

export const meetingsSceneAnswerOf = (): IpcHandler => {
  return (command, payload) => {
    if (command !== 'db_select') {
      return null;
    }
    const sql = (payloadString({ payload, key: 'sql' }) ?? '').replace(/\s+/g, ' ');
    const [first] = payloadParams({ payload });
    if (sql.includes('FROM meetings WHERE id = ?')) {
      return MEETINGS.filter((row) => row.id === first);
    }
    if (sql.includes('FROM meetings')) {
      return MEETINGS;
    }
    if (sql.includes('FROM meeting_captures c')) {
      return FACTS;
    }
    if (sql.includes('FROM meeting_segments')) {
      return first === SYNC_ID ? SYNC_LINES : first === ONBOARDING_ID ? ONBOARDING_LINES : [];
    }
    if (sql.includes('FROM meeting_speakers')) {
      return first === SYNC_ID ? SPEAKERS : [];
    }
    if (sql.includes('FROM meeting_reports WHERE meeting_id')) {
      return first === SYNC_ID
        ? [REPORT_ROW]
        : first === ONBOARDING_ID
          ? [REPORT_OF_ONBOARDING]
          : [];
    }
    if (sql.includes('FROM meeting_reports')) {
      return [{ meeting_id: SYNC_ID }, { meeting_id: ONBOARDING_ID }];
    }
    if (sql.includes('FROM reminders WHERE meeting_id = ?')) {
      return NOTES.filter((row) => row.meeting_id === first);
    }
    if (sql.includes('FROM reminders WHERE meeting_id IS NOT NULL')) {
      return NOTE_COUNTS;
    }
    return null;
  };
};

export const installMeetingsScene = (): void => {
  mockSceneIpc(meetingsSceneAnswerOf());
};
