export type NoteChoice = Readonly<{
  day: number | null;
  minutes: number | null;
  isRepeatOff: boolean;
  isOff: boolean;
}>;

export const NO_NOTE_CHOICE: NoteChoice = {
  day: null,
  minutes: null,
  isRepeatOff: false,
  isOff: false,
};
