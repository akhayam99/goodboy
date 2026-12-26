export type NoteChoice = Readonly<{
  day: number | null;
  minutes: number | null;
  isOff: boolean;
}>;

export const NO_NOTE_CHOICE: NoteChoice = { day: null, minutes: null, isOff: false };
