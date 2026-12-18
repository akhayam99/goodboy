import { useAppStore } from '../../../../store';

export const useVoiceTurnIds = (): ReadonlyArray<string> =>
  useAppStore((state) => state.voiceTurnIds);
