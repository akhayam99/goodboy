import { useEffect } from 'react';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly isReady: boolean;
};

export const useSlackDraftCheck = ({ isReady }: Params): void => {
  const checkSentSlackDrafts = useAppStore((state) => state.checkSentSlackDrafts);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    void checkSentSlackDrafts();
  }, [checkSentSlackDrafts, isReady]);
};
