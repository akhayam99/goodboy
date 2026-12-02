import { create } from 'zustand';
import type { TranscribeNote } from './callChipTranscribeTypes';
import type { ChipCall } from './callChipTypes';

export type TranscribeIntent =
  | Readonly<{ kind: 'none' }>
  | Readonly<{ kind: 'model'; meetingKey: string; title: string }>
  | Readonly<{
      kind: 'saved';
      meetingKey: string;
      title: string;
      minutes: number;
      isLeft: boolean;
    }>;

type CallChipTranscribeState = {
  readonly intent: TranscribeIntent;
  readonly note: TranscribeNote | null;
  readonly upcoming: ReadonlyArray<ChipCall>;
  readonly live: ReadonlyArray<ChipCall>;
  readonly adhocMeetingKeys: ReadonlyArray<string>;
};

export const useCallChipTranscribeStore = create<CallChipTranscribeState>(() => ({
  intent: { kind: 'none' },
  note: null,
  upcoming: [],
  live: [],
  adhocMeetingKeys: [],
}));
