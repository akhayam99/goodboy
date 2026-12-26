import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TabEndSlotContext } from './tabEndSlotContext';

type Props = {
  readonly children: ReactNode;
};

export const TabEnd = ({ children }: Props) => {
  const slot = useContext(TabEndSlotContext);
  if (slot === null) {
    return (
      <div className="flex min-h-9 min-w-0 items-center justify-end gap-tight empty:hidden">
        {children}
      </div>
    );
  }
  return createPortal(children, slot);
};
