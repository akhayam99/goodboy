import type { ReactNode } from 'react';
import { useIsHeadFramed } from '../hooks/useIsHeadFramed';
import { HeadSlotPortal } from './HeadSlotPortal';

type Props = {
  readonly children: ReactNode;
};

export const PageHeadFill = ({ children }: Props) => {
  const isFramed = useIsHeadFramed();
  if (!isFramed) {
    return null;
  }
  return <HeadSlotPortal slot="page">{children}</HeadSlotPortal>;
};
