import type { MeetingSettingsPane } from '@goodboy/types';
import type { CallEnd } from './callEndOf';

export type TranscribePhase =
  'waiting' | 'live' | 'paused' | 'mic-only' | 'call-only' | 'writing' | 'failed';

export type ModelAction = 'cancel' | 'retry';

export type RecorderOp = 'start' | 'pause' | 'resume' | 'stop';

export type TranscribeView =
  | Readonly<{
      kind: 'model';
      title: string;
      text: string;
      percent: number | null;
      action: ModelAction | null;
      actionLabel: string | null;
    }>
  | Readonly<{
      kind: 'notice';
      title: string;
      meetingKey: string;
      noticeText: string;
    }>
  | Readonly<{
      kind: 'transcribing';
      title: string;
      meetingKey: string;
      phase: TranscribePhase;
      elapsedMs: number;
      runningSince: number | null;
      callEnd: CallEnd | null;
      canReturn: boolean;
      line: string | null;
      pane: MeetingSettingsPane | null;
    }>
  | Readonly<{
      kind: 'saved';
      title: string;
      meetingKey: string;
      minutes: number;
    }>;

export type TranscribeAction =
  | Readonly<{ kind: 'transcribe' }>
  | Readonly<{ kind: 'model-retry' }>
  | Readonly<{ kind: 'model-cancel' }>
  | Readonly<{ kind: 'close-saved' }>
  | Readonly<{ kind: 'recorder'; op: RecorderOp; meetingKey: string }>
  | Readonly<{ kind: 'open-meeting'; meetingKey: string }>
  | Readonly<{ kind: 'open-settings'; pane: MeetingSettingsPane }>;
