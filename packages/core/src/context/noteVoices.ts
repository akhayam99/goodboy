import type { SlotKey } from './slots';

export type NoteVoices = {
  readonly decided: {
    readonly own: string;
    readonly noted: string;
  } | null;
  readonly ownKeys: ReadonlyArray<SlotKey>;
  readonly ownHeadings: ReadonlyArray<string>;
};

export const UNKNOWN_VOICES: NoteVoices = { decided: null, ownKeys: [], ownHeadings: [] };
