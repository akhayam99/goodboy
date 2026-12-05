import { useContext, useLayoutEffect } from 'react';
import { SessionHeadSlotsContext } from '../../../sessionHeadSlotsContext';

export const useReadingClaim = (): void => {
  const claim = useContext(SessionHeadSlotsContext)?.claim ?? null;
  useLayoutEffect(() => {
    if (claim === null) {
      return;
    }
    claim({ part: 'reading', isClaimed: true });
    return () => claim({ part: 'reading', isClaimed: false });
  }, [claim]);
};
