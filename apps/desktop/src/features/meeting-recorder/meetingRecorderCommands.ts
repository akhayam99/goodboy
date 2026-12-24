import type {
  CallPresenceSnapshot,
  MeetingCaptureMove,
  MeetingLineRemoval,
  MeetingRecorderSnapshot,
  MeetingRemovedLines,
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

type MoveParams = {
  readonly fromMeetingId: string;
  readonly toMeetingId: string;
};

type UndoMoveParams = {
  readonly receipt: MeetingCaptureMove;
};

type RemoveLinesParams = {
  readonly meetingId: string;
  readonly lineIds: ReadonlyArray<string>;
};

type RestoreLinesParams = {
  readonly removed: MeetingRemovedLines;
};

type OpenSettingsParams = {
  readonly pane: MeetingSettingsPane;
};

type WatchParams = {
  readonly isWatching: boolean;
};

type ExpectParams = {
  readonly apps: ReadonlyArray<string> | null;
};

export const meetingRecorderCommands = {
  presence: (): Promise<CallPresenceSnapshot> =>
    invokeCommand<CallPresenceSnapshot>('call_presence_snapshot'),
  watchPresence: ({ isWatching }: WatchParams): Promise<CallPresenceSnapshot> =>
    invokeCommand<CallPresenceSnapshot>('call_presence_watch', { isWatching }),
  expectPresence: ({ apps }: ExpectParams): Promise<void> =>
    invokeCommand<void>('call_presence_expect', { apps }),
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
  resume: ({ meetingKey }: TargetParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_resume', { meetingKey }),
  stop: ({ meetingKey }: TargetParams): Promise<MeetingRecorderSnapshot> =>
    invokeCommand<MeetingRecorderSnapshot>('meeting_recorder_stop', { meetingKey }),
  moveCaptures: ({ fromMeetingId, toMeetingId }: MoveParams): Promise<MeetingCaptureMove> =>
    invokeCommand<MeetingCaptureMove>('meeting_recorder_move_captures', {
      request: { fromMeetingId, toMeetingId },
    }),
  undoMove: ({ receipt }: UndoMoveParams): Promise<void> =>
    invokeCommand<void>('meeting_recorder_undo_move', { receipt }),
  removeLines: ({ meetingId, lineIds }: RemoveLinesParams): Promise<MeetingLineRemoval> =>
    invokeCommand<MeetingLineRemoval>('meeting_recorder_remove_lines', {
      request: { meetingId, lineIds },
    }),
  restoreLines: ({ removed }: RestoreLinesParams): Promise<boolean> =>
    invokeCommand<boolean>('meeting_recorder_restore_lines', { removed }),
  openSettings: ({ pane }: OpenSettingsParams): Promise<void> =>
    invokeCommand<void>('open_privacy_settings', { pane }),
};
