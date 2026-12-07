import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SessionHeadSlotsContext } from '../sessionHeadSlotsContext';

type Props = {
  readonly children: ReactNode;
};

export const PageHeadFill = ({ children }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  const claim = slots?.claim ?? null;
  useLayoutEffect(() => {
    if (claim === null) {
      return;
    }
    claim({ part: 'page', isClaimed: true });
    return () => claim({ part: 'page', isClaimed: false });
  }, [claim]);
  if (slots === null || slots.page === null) {
    return null;
  }
  return createPortal(children, slots.page);
};
