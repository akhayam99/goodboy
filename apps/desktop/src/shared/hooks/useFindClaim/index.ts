import { useEffect, useRef } from 'react';
import { findClaims } from '../../keyboard/findClaims';

type Params = {
  readonly open: () => void;
  readonly isOn: boolean;
  readonly isFocused?: () => boolean;
};

export const useFindClaim = ({ open, isOn, isFocused }: Params): void => {
  const openRef = useRef(open);
  openRef.current = open;
  const isFocusedRef = useRef(isFocused);
  isFocusedRef.current = isFocused;

  useEffect(() => {
    if (!isOn) {
      return;
    }
    return findClaims.claim({
      open: () => openRef.current(),
      isFocused:
        isFocusedRef.current === undefined ? undefined : () => isFocusedRef.current?.() === true,
    });
  }, [isOn]);
};
