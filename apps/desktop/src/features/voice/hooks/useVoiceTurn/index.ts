import { useAppStore } from '../../../../store';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';

type Params = {
  readonly id: string;
};

export const useVoiceTurn = ({ id }: Params): VoiceTurnEntry | undefined =>
  useAppStore((state) => state.voiceTurns[id]);
