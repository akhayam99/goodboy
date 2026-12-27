import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../../../../../shared/lib/storage-keys';
import { storedText } from '../../../../../shared/lib/storedText';

type Params = {
  readonly isReady: boolean;
};

const TOLD = '1';

export const useRingNote = ({ isReady }: Params): boolean => {
  const [isNew] = useState(() => storedText.read({ key: STORAGE_KEYS.noteRingTold }) !== TOLD);
  const isShown = isNew && isReady;

  useEffect(() => {
    if (isShown) {
      storedText.write({ key: STORAGE_KEYS.noteRingTold, text: TOLD });
    }
  }, [isShown]);

  return isShown;
};
