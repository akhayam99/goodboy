import { useRef, type ReactNode } from 'react';
import { DockRebuiltContext } from '../dockRebuiltContext';
import { useIsDockRebuilt } from '../useIsDockRebuilt';

type Props = {
  readonly children: ReactNode;
};

export const DockRebuiltHold = ({ children }: Props) => {
  const heldRef = useRef(useIsDockRebuilt());
  const release = () => {
    heldRef.current = false;
  };
  return (
    <DockRebuiltContext.Provider value={heldRef}>
      <div className="contents" onFocusCapture={release} onPointerDownCapture={release}>
        {children}
      </div>
    </DockRebuiltContext.Provider>
  );
};
