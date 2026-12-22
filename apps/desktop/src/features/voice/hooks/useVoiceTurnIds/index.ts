import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { isTurnHere } from '../../isTurnHere';

export const useVoiceTurnIds = (): ReadonlyArray<string> =>
  useAppStore(
    useShallow((state) => state.voiceTurnIds.filter((turnId) => isTurnHere({ state, turnId }))),
  );
