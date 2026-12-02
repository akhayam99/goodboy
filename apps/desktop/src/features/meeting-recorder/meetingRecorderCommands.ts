import type {
  CallPresenceSnapshot,
  MeetingRecorderSnapshot,
  MeetingSettingsPane,
  MeetingTranscriptSegment,
} from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';

type TargetParams = {
  readonly meetingKey: string;
};

type StartParams = TargetParams & {
  readonly hasConsent: boolean;
};

type SetMicParams = TargetParams & {
  readonly isPaused: boolean;
};

type OpenSettingsParams = {
  readonly pane: MeetingSettingsPane;
};

type WatchParams = {
  readonly isWatching: boolean;
};

export const meetingRecorderCommands = {
  presence: (): Promise<CallPresenceSnapshot> =>
    invokeCommand<CallPresenceSnapshot>('call_presence_snapshot'),
  watchPresence: ({ isWatching }: WatchParams): Promise<CallPresenceSnapshot> =>
    invokeCommand<CallPresenceSnapshot>('call_presence_watch', { isWatching }),
  state: (): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_state'),
  segments: ({ meetingKey }: TargetParams): Promise<ReadonlyArray<MeetingTranscriptSegment>> =>
    invokeCommand<ReadonlyArray<MeetingTranscriptSegment>>('meeting_recorder_segments', {
      meetingKey,
    }),
  start: ({ meetingKey, hasConsent }: StartParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_start', { meetingKey, hasConsent }),
  pause: ({ meetingKey }: TargetParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_pause', { meetingKey }),
  setMic: ({ meetingKey, isPaused }: SetMicParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_set_mic', { meetingKey, isPaused }),
  resume: ({ meetingKey }: TargetParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_resume', { meetingKey }),
  stop: ({ meetingKey }: TargetParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_stop', { meetingKey }),
  openSettings: ({ pane }: OpenSettingsParams): Promise<void> =>
    invokeCommand<void>('open_privacy_settings', { pane }),
};
