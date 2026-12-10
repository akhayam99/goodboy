import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ToolbarSlotContext } from './toolbarSlotContext';

type Props = {
  readonly children: ReactNode;
};

export const ToolbarPortal = ({ children }: Props) => {
  const slot = useContext(ToolbarSlotContext);
  if (slot === null) {
    return children;
  }
  return slot.element === null ? null : createPortal(children, slot.element);
};
