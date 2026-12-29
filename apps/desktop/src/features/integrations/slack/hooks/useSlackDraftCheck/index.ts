import { useEffect } from 'react';
import { isWindowInFront } from '../../../../../shared/lib/isWindowInFront';
import { useAppStore } from '../../../../../store';

const REST_MS = 60_000;

type Params = {
  readonly isReady: boolean;
};

export const useSlackDraftCheck = ({ isReady }: Params): void => {
  const checkSentSlackDrafts = useAppStore((state) => state.checkSentSlackDrafts);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    let isResting = false;
    let isAskedAgain = false;
    let timer: number | null = null;

    const check = (): void => {
      isResting = true;
      isAskedAgain = false;
      timer = window.setTimeout(() => {
        isResting = false;
        if (isAskedAgain) {
          check();
        }
      }, REST_MS);
      void checkSentSlackDrafts();
    };

    const onReturn = (): void => {
      if (!isWindowInFront()) {
        return;
      }
      if (isResting) {
        isAskedAgain = true;
        return;
      }
      check();
    };

    check();
    window.addEventListener('focus', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      window.removeEventListener('focus', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, [checkSentSlackDrafts, isReady]);
};
