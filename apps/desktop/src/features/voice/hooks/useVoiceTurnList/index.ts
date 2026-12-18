import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import type { VoiceTurnEntry } from '../../../../store/slices/voice/state';

export const useVoiceTurnList = (): ReadonlyArray<VoiceTurnEntry> =>
  useAppStore(
    useShallow((state) => state.voiceTurnIds.flatMap((id) => state.voiceTurns[id] ?? [])),
  );
