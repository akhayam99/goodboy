import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SessionHeadSlotsContext } from '../sessionHeadSlotsContext';

type Props = {
  readonly children: ReactNode;
};

export const PageHeadFill = ({ children }: Props) => {
  const page = useContext(SessionHeadSlotsContext)?.page ?? null;
  return page === null ? null : createPortal(children, page);
};
