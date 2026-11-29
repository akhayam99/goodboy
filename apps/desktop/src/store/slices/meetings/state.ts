import type {
  MeetingId,
  MeetingReport,
  MeetingSpeaker,
  MeetingTextFact,
  MeetingTranscriptLine,
  ReminderEntry,
} from '@goodboy/types';
import type { MeetingState } from '../../../features/meetings/meetingStateOf';
import type { MeetingWarning } from '../../../features/meetings/retentionOf';

export type MeetingsView =
  | { readonly kind: 'closed' }
  | { readonly kind: 'list' }
  | { readonly kind: 'meeting'; readonly meetingId: MeetingId };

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

export type MeetingsState = {
  readonly meetingsView: MeetingsView;
  readonly meetingsList: ReadonlyArray<MeetingState> | null;
  readonly meetingsFacts: ReadonlyArray<MeetingTextFact>;
  readonly meetingsWarnings: ReadonlyArray<MeetingWarning>;
  readonly meetingPage: MeetingPageState | null;
};

export const meetingsInitialState: MeetingsState = {
  meetingsView: { kind: 'closed' },
  meetingsList: null,
  meetingsFacts: [],
  meetingsWarnings: [],
  meetingPage: null,
};
