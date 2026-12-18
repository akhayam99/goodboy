import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Params = {
  readonly entries: ReadonlyArray<VoiceTurnEntry>;
};

type TurnsState = {
  readonly voiceTurns: Readonly<Record<string, VoiceTurnEntry>>;
  readonly voiceTurnIds: ReadonlyArray<string>;
};

export const turnsStateOf = ({ entries }: Params): TurnsState => ({
  voiceTurns: Object.fromEntries(entries.map((entry) => [entry.id, entry])),
  voiceTurnIds: entries.map((entry) => entry.id),
});
