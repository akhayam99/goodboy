import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SessionHeadSlotsContext } from '../sessionHeadSlotsContext';

type Props = {
  readonly slot: 'page' | 'row' | 'aside';
  readonly children: ReactNode;
};

export const HeadSlotPortal = ({ slot, children }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  const claim = slots?.claim ?? null;
  const isPage = slot === 'page';
  const isRow = slot === 'row';
  useLayoutEffect(() => {
    if (claim === null) {
      return;
    }
    if (isPage) {
      claim({ part: 'page', isClaimed: true });
    }
    if (isRow) {
      claim({ part: 'row', isClaimed: true });
    }
    return () => {
      if (isPage) {
        claim({ part: 'page', isClaimed: false });
      }
      if (isRow) {
        claim({ part: 'row', isClaimed: false });
      }
    };
  }, [isPage, isRow, claim]);
  const target = slots === null ? null : slots[slot];
  if (target === null) {
    return null;
  }
  return createPortal(children, target);
};
