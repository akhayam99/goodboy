import type { VoiceSpoken } from '../../../store/slices/voice/state';

type Params = {
  readonly spoken: readonly VoiceSpoken[];
};

export const spokenLengthOf = ({ spoken }: Params): number =>
  spoken.reduce((sum, phrase) => sum + phrase.said.length, 0);
