import { useContext, useState } from 'react';
import { DockRebuiltContext } from '../dockRebuiltContext';

export const useIsDockRebuilt = (): boolean => {
  const isRebuilt = useContext(DockRebuiltContext);
  const [wasRebuilt] = useState(isRebuilt);
  return wasRebuilt;
};
