import type { MeetingSnapshot } from '@goodboy/db/meetings';
import type {
  MeetingId,
  MeetingReport,
  MeetingSpeaker,
  MeetingTextFact,
  MeetingTranscriptLine,
  ReminderEntry,
} from '@goodboy/types';
import type { MeetingState } from '../../../features/meetings/meetingStateOf';
import type { MeetingTab } from '../../../features/meetings/meetingTab';

export type MeetingsView =
  | { readonly kind: 'closed' }
  | { readonly kind: 'list' }
  | { readonly kind: 'meeting'; readonly meetingId: MeetingId; readonly tab: MeetingTab };

export type MeetingPageDetail = Readonly<{
  state: MeetingState;
  notes: ReadonlyArray<ReminderEntry>;
  lines: ReadonlyArray<MeetingTranscriptLine>;
  speakers: ReadonlyArray<MeetingSpeaker>;
  report: MeetingReport | null;
}>;

export type MeetingPageState =
  | { readonly status: 'loading'; readonly meetingId: MeetingId }
  | { readonly status: 'deleted'; readonly meetingId: MeetingId }
  | {
      readonly status: 'ready';
      readonly meetingId: MeetingId;
      readonly detail: MeetingPageDetail;
    };

export type MeetingUndo = Readonly<{
  meetingId: MeetingId;
  snapshot: MeetingSnapshot;
  minutes: number;
}>;

export type MeetingUndos = Readonly<Partial<Record<MeetingId, MeetingUndo>>>;

export type MeetingsState = {
  readonly meetingsView: MeetingsView;
  readonly meetingsList: ReadonlyArray<MeetingState> | null;
  readonly meetingsFacts: ReadonlyArray<MeetingTextFact>;
  readonly meetingPage: MeetingPageState | null;
  readonly meetingUndos: MeetingUndos;
};

export const meetingsInitialState: MeetingsState = {
  meetingsView: { kind: 'closed' },
  meetingsList: null,
  meetingsFacts: [],
  meetingPage: null,
  meetingUndos: {},
};
