import type { MeetingKey } from '@goodboy/types';
import type { StatusMarkSpec } from '@goodboy/ui';
import type { AwayBanner } from '../../notifications/away/awayBannersOf';
import type { TranscribeAction, TranscribeView } from './callChipTranscribeTypes';

export type CallMoment = 'five-minutes' | 'one-minute' | 'snoozed' | 'ended';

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

export type ChipState =
  | Readonly<{ kind: 'hidden' }>
  | Readonly<{ kind: 'soon' | 'countdown' | 'check-link'; call: ChipCall }>
  | Readonly<{ kind: 'snoozed'; call: ChipCall; until: number }>
  | Readonly<{ kind: 'offered'; call: ChipCall; app: string; offeredAt: number }>
  | Readonly<{ kind: 'in-call'; call: ChipCall; joinedAt: number; isOfferAnswered?: boolean }>
  | Readonly<{
      kind: 'after';
      call: ChipCall;
      joinedAt: number;
      held: ReadonlyArray<AwayBanner>;
    }>;

export type ReducerAction =
  | Readonly<{ kind: 'join' | 'snooze' | 'hide' | 'return' | 'not-now' }>
  | Readonly<{ kind: 'joined'; call: ChipCall }>
  | Readonly<{ kind: 'open'; rowKey: string }>;

export type ChipAction = ReducerAction | TranscribeAction;

export type ChipInput =
  | Readonly<{ kind: 'alert'; moment: CallMoment; call: ChipCall }>
  | Readonly<{ kind: 'ended'; call: ChipCall; held: ReadonlyArray<AwayBanner> }>
  | Readonly<{ kind: 'snoozed'; eventId: string; until: number }>
  | Readonly<{ kind: 'joined'; call: ChipCall }>
  | Readonly<{ kind: 'detected'; call: ChipCall; app: string }>
  | Readonly<{ kind: 'accepted' | 'lapsed'; callId: string }>
  | Readonly<{ kind: 'join' | 'snooze' | 'hide' | 'return' | 'not-now' }>;

export type ChipEffect =
  | Readonly<{ kind: 'open-link'; call: ChipCall }>
  | Readonly<{ kind: 'snooze'; eventId: string; at: number }>
  | Readonly<{ kind: 'quiet'; eventId: string; until: number }>
  | Readonly<{ kind: 'declined'; call: ChipCall; at: number }>;

export type ChipDecision = Readonly<{
  key: string;
  canClose: boolean;
  isReminder?: boolean;
}>;

export type ChipRow = Readonly<{
  key: string;
  text: string;
  mark: StatusMarkSpec;
  canOpen: boolean;
}>;

export type ChipView =
  | TranscribeView
  | Readonly<{
      kind: 'soon';
      title: string;
      start: number;
      host: string;
      canJoin?: boolean;
      rows: ReadonlyArray<ChipRow>;
    }>
  | Readonly<{
      kind: 'countdown';
      title: string;
      start: number;
      end: number;
      host: string;
      canJoin?: boolean;
      people: ReadonlyArray<string>;
    }>
  | Readonly<{ kind: 'check-link'; title: string; host: string }>
  | Readonly<{ kind: 'snoozed'; start: number; until: number }>
  | Readonly<{
      kind: 'offered';
      app: string;
      startedAt: number;
      matchedTitle: string | null;
    }>
  | Readonly<{
      kind: 'in-call';
      title: string;
      end: number | null;
      joinedAt: number;
      heldCount: number;
      canTranscribe: boolean;
      canReturn: boolean;
    }>
  | Readonly<{
      kind: 'after';
      start: number;
      end: number;
      rows: ReadonlyArray<ChipRow>;
    }>;

export type ChipFrame = Readonly<{
  view: ChipView;
  canClose: boolean;
}>;
