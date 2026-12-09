import { useEffect, useRef } from 'react';
import { findClaims } from '../../keyboard/findClaims';

type Params = {
  readonly open: () => void;
  readonly isOn: boolean;
};

export const useFindClaim = ({ open, isOn }: Params): void => {
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    if (!isOn) {
      return;
    }
    return findClaims.claim({ open: () => openRef.current() });
  }, [isOn]);
};
