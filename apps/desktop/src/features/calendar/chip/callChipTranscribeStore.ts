import { create } from 'zustand';
import type { FaultRetry } from './callChipTranscribeTypes';
import type { ChipCall } from './callChipTypes';

export type TranscribeIntent =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'model'; meetingKey: string; title: string }>
  | Readonly<{
      kind: 'fault';
      title: string;
      reason: string;
      retry: FaultRetry | null;
      call: ChipCall | null;
    }>
  | Readonly<{
      kind: 'saved';
      meetingKey: string;
      title: string;
      minutes: number;
      savedAt: number;
    }>;

export type PendingStart = Readonly<{
  meetingKey: string;
  call: ChipCall;
}>;

type CallChipTranscribeState = {
  readonly intent: TranscribeIntent;
  readonly pendingStart: PendingStart | null;
  readonly isStartAsked: boolean;
  readonly upcoming: ReadonlyArray<ChipCall>;
  readonly live: ReadonlyArray<ChipCall>;
  readonly adhocMeetingKeys: ReadonlyArray<string>;
};

export const useCallChipTranscribeStore = create<CallChipTranscribeState>(() => ({
  intent: { kind: 'none' },
  pendingStart: null,
  isStartAsked: false,
  upcoming: [],
  live: [],
  adhocMeetingKeys: [],
}));
