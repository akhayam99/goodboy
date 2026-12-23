import type { MeetingPauseCause, MeetingSettingsPane } from '@goodboy/types';
import type { CallEnd } from './callEndOf';

export type TranscribePhase =
  'waiting' | 'live' | 'paused' | 'mic-only' | 'call-only' | 'writing' | 'failed';

export type RecorderOp = 'start' | 'pause' | 'resume' | 'pause-me' | 'resume-me' | 'stop';

export type FaultRetry = 'transcribe' | 'model-retry' | 'join';

export type TranscribeView =
  | Readonly<{
      kind: 'model';
      percent: number | null;
    }>
  | Readonly<{
      kind: 'fault';
      title: string;
      reason: string;
      retry: FaultRetry | null;
    }>
  | Readonly<{
      kind: 'notice';
      meetingKey: string;
      noticeText: string;
    }>
  | Readonly<{
      kind: 'transcribing';
      meetingKey: string;
      phase: TranscribePhase;
      elapsedMs: number;
      runningSince: number | null;
      callEnd: CallEnd | null;
      pauseCause: MeetingPauseCause | null;
      isMicPaused: boolean;
      reason: string | null;
      pane: MeetingSettingsPane | null;
      noticeText: string;
      heardAtMs: number;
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
  | Readonly<{ kind: 'close-card' }>
  | Readonly<{ kind: 'recorder'; op: RecorderOp; meetingKey: string }>
  | Readonly<{ kind: 'left-call'; meetingKey: string; canEnd: boolean }>
  | Readonly<{ kind: 'back-in-call'; meetingKey: string }>
  | Readonly<{ kind: 'keep-going'; meetingKey: string }>
  | Readonly<{ kind: 'open-meeting'; meetingKey: string }>
  | Readonly<{ kind: 'open-settings'; pane: MeetingSettingsPane }>;
