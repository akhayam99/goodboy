export const MEETING_RECORDER_STATES = [
  'idle',
  'consenting',
  'recording',
  'paused',
  'stopping',
  'failed',
] as const;
export type MeetingRecorderState = (typeof MEETING_RECORDER_STATES)[number];

export const MEETING_CHANNEL_STATUSES = ['off', 'capturing', 'denied', 'unavailable'] as const;
export type MeetingChannelStatus = (typeof MEETING_CHANNEL_STATUSES)[number];

export const MEETING_CHANNELS = ['mic', 'system'] as const;
export type MeetingChannel = (typeof MEETING_CHANNELS)[number];

export const MEETING_FAILURE_KINDS = [
  'permission-denied',
  'not-available-here',
  'device-lost',
  'capture-failed',
  'no-window',
] as const;
export type MeetingFailureKind = (typeof MEETING_FAILURE_KINDS)[number];

export const MEETING_SETTINGS_PANES = ['microphone', 'screenRecording'] as const;
export type MeetingSettingsPane = (typeof MEETING_SETTINGS_PANES)[number];

export const MEETING_ENGINE_STATUSES = ['not-installed', 'ready', 'failed'] as const;
export type MeetingEngineStatus = (typeof MEETING_ENGINE_STATUSES)[number];

export const MEETING_PAUSE_CAUSES = ['me', 'left'] as const;
export type MeetingPauseCause = (typeof MEETING_PAUSE_CAUSES)[number];

export type MeetingRecorderFailure = Readonly<{
  kind: MeetingFailureKind;
  message: string;
  pane: MeetingSettingsPane | null;
}>;

export type MeetingRecorderSnapshot = Readonly<{
  state: MeetingRecorderState;
  revision: number;
  meetingKey: string | null;
  elapsedMs: number;
  mic: MeetingChannelStatus;
  system: MeetingChannelStatus;
  failure: MeetingRecorderFailure | null;
  notice: MeetingRecorderFailure | null;
  hasHeardCall: boolean;
  engine: MeetingEngineStatus;
  segmentCount: number;
  isCaptureAvailable: boolean;
  pauseCause: MeetingPauseCause | null;
  leaveEndAt: number | null;
  leftAt: number | null;
  rejoinUntil: number | null;
  keepGoingUntil: number | null;
}>;

export type CallPresencePhase = 'present' | 'gone';

export type CallPresenceKind = 'app' | 'browser';

export type CallPresenceFamily = Readonly<{
  family: string;
  label: string;
  kind: CallPresenceKind;
  phase: CallPresencePhase;
  episode: number;
  startedAtMs: number;
  goneAtMs: number | null;
  isMeasured: boolean;
  canEndByPresence: boolean;
  canFollowMute: boolean;
}>;

export type CallPresenceSnapshot = Readonly<{
  revision: number;
  isWatching: boolean;
  families: ReadonlyArray<CallPresenceFamily>;
}>;

export type MeetingTranscriptSegment = Readonly<{
  channel: MeetingChannel;
  startMs: number;
  endMs: number;
  text: string;
}>;

export type MeetingRemovedLine = Readonly<{
  id: string;
  captureId: string;
  seq: number;
  channel: string;
  startMs: number;
  endMs: number;
  text: string;
  confidence: number | null;
  speakerKey: string | null;
  createdAt: number;
  updatedAt: number;
}>;

export type MeetingRemovedLines = Readonly<{
  meetingId: string;
  lines: ReadonlyArray<MeetingRemovedLine>;
  firstStartedAt: number | null;
  purgeMark: string | null;
}>;

export type MeetingLineRemoval =
  | Readonly<{ status: 'removed'; removed: MeetingRemovedLines }>
  | Readonly<{ status: 'busy' | 'missing' }>;

export type MeetingCaptureMove = Readonly<{
  fromMeetingId: string;
  toMeetingId: string;
  moved: ReadonlyArray<Readonly<{ captureId: string; shiftMs: number }>>;
  targetCaptureIds: ReadonlyArray<string>;
  targetShiftMs: number;
  remapped: ReadonlyArray<Readonly<{ fromKey: string; toKey: string }>>;
  keptKeys: ReadonlyArray<string>;
}>;
