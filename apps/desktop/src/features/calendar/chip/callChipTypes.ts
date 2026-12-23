import type { MeetingKey } from '@goodboy/types';
import type { TranscribeAction, TranscribeView } from './callChipTranscribeTypes';
import type { ChipFace, RecordClock } from './chipFaceTypes';

export type CallMoment = 'five-minutes' | 'one-minute' | 'ended';

export type ArmedCall = Readonly<{
  eventId: string;
  start: number;
  end: number;
}>;

export type CallAlert = ArmedCall &
  Readonly<{
    moment: CallMoment;
  }>;

export type ChipCall = Readonly<{
  id: string;
  title: string;
  start: number;
  end: number;
  key: MeetingKey;
  link: string | null;
  isLinkTrusted: boolean;
  isDeclined?: boolean;
  people: ReadonlyArray<string>;
}>;

export type ChipReminder = 'soon' | 'countdown';

export type ChipState =
  | Readonly<{ kind: 'hidden' }>
  | Readonly<{ kind: ChipReminder | 'check-link'; call: ChipCall }>
  | Readonly<{
      kind: 'offered';
      call: ChipCall;
      app: string | null;
      offeredAt: number;
      isJoined: boolean;
      reminder: ChipReminder | null;
    }>;

export type ReducerAction =
  Readonly<{ kind: 'join' | 'hide' }> | Readonly<{ kind: 'joined'; call: ChipCall }>;

export type ChipAction = ReducerAction | TranscribeAction;

export type ChipInput =
  | Readonly<{ kind: 'alert'; moment: CallMoment; call: ChipCall }>
  | Readonly<{ kind: 'ended'; call: ChipCall }>
  | Readonly<{ kind: 'joined'; call: ChipCall }>
  | Readonly<{ kind: 'detected'; call: ChipCall; app: string }>
  | Readonly<{ kind: 'accepted'; call: ChipCall }>
  | Readonly<{ kind: 'lapsed'; callId: string }>
  | Readonly<{ kind: 'join' | 'hide' }>;

export type ChipEffect =
  | Readonly<{ kind: 'open-link'; call: ChipCall }>
  | Readonly<{ kind: 'quiet'; eventId: string; until: number }>
  | Readonly<{ kind: 'answered'; call: ChipCall; at: number; isDeclined: boolean }>;

export type ChipDecision = Readonly<{
  key: string;
  canClose: boolean;
  isReminder?: boolean;
}>;

export type ChipView =
  | TranscribeView
  | Readonly<{
      kind: 'soon';
      title: string;
      start: number;
      canJoin: boolean;
      recording: RecordClock | null;
    }>
  | Readonly<{
      kind: 'countdown';
      title: string;
      start: number;
      canJoin: boolean;
      canTranscribe: boolean;
      recording: RecordClock | null;
    }>
  | Readonly<{ kind: 'check-link'; title: string; host: string }>
  | Readonly<{
      kind: 'offered';
      title: string;
      app: string | null;
      start: number;
      isOnCalendar: boolean;
      canJoin: boolean;
    }>;

export type ChipFrame = Readonly<{
  view: ChipFace;
  canClose: boolean;
  isDecisionClosed: boolean;
}>;
