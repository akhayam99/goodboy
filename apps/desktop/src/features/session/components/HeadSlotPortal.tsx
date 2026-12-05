import { useContext, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SessionHeadSlotsContext } from '../sessionHeadSlotsContext';

type Props = {
  readonly slot: 'title' | 'meta' | 'row' | 'aside';
  readonly isPageHeading?: boolean;
  readonly children: ReactNode;
};

export const HeadSlotPortal = ({ slot, isPageHeading = slot === 'title', children }: Props) => {
  const slots = useContext(SessionHeadSlotsContext);
  const claim = slots?.claim ?? null;
  const isTitle = slot === 'title';
  const isRow = slot === 'row';
  useLayoutEffect(() => {
    if (claim === null) {
      return;
    }
    if (isTitle) {
      claim({ part: 'title', isClaimed: true });
    }
    if (isRow) {
      claim({ part: 'row', isClaimed: true });
    }
    if (isPageHeading) {
      claim({ part: 'heading', isClaimed: true });
    }
    return () => {
      if (isTitle) {
        claim({ part: 'title', isClaimed: false });
      }
      if (isRow) {
        claim({ part: 'row', isClaimed: false });
      }
      if (isPageHeading) {
        claim({ part: 'heading', isClaimed: false });
      }
    };
  }, [isTitle, isRow, isPageHeading, claim]);
  const target = slots === null ? null : slots[slot];
  if (target === null) {
    return null;
  }
  return createPortal(children, target);
};
