import { useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DockCellContext, DockPanelHostContext } from '@goodboy/ui';
import { toolHold } from '../../shared/shellFocus/toolHold';

type Props = {
  readonly children: ReactNode;
};

export const HeldToolHost = ({ children }: Props) => {
  const key = useContext(DockCellContext);
  const host = useContext(DockPanelHostContext);
  const [isHeld, setIsHeld] = useState(() => key !== null && toolHold.isHeld({ key }));
  useEffect(() => setIsHeld(false), []);
  const value = useMemo(
    () => (host === null || !isHeld ? host : { ...host, isHandedOver: true }),
    [host, isHeld],
  );
  return <DockPanelHostContext.Provider value={value}>{children}</DockPanelHostContext.Provider>;
};
