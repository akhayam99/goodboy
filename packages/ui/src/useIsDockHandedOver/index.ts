import { useEffect, useState } from 'react';
import type { DockGridSpec } from '../dockGridSpec';

type Params = {
  readonly dockGrid: DockGridSpec | null;
};

export const useIsDockHandedOver = ({ dockGrid }: Params): boolean => {
  const isHost = dockGrid !== null;
  const [wasHost, setWasHost] = useState(false);
  useEffect(() => setWasHost(isHost), [isHost]);
  return isHost && !wasHost;
};
