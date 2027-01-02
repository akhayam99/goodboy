import type { ReactNode } from 'react';
import { DrawerParkedContext, useIsDrawerParked } from '@goodboy/ui';
import { selectIsSessionDetailHeld } from '../../shared/navigation/selectIsSessionDetailHeld';
import { useAppStore } from '../../store';
import { usePageDetail } from '../hooks/usePageDetail';
import { PageDetail } from './PageDetail';

type Props = {
  readonly children: ReactNode;
};

export const ShellDetail = ({ children }: Props) => {
  const isParked = useIsDrawerParked();
  const isSessionHeld = useAppStore((state) => selectIsSessionDetailHeld({ state }));
  const hasPagePanel = usePageDetail() !== null;
  return (
    <>
      {isSessionHeld ? (
        <div className={hasPagePanel ? 'hidden' : 'contents'} inert={hasPagePanel}>
          <DrawerParkedContext.Provider value={isParked || hasPagePanel}>
            {children}
          </DrawerParkedContext.Provider>
        </div>
      ) : null}
      {hasPagePanel ? <PageDetail /> : null}
    </>
  );
};
