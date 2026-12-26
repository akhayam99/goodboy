import { useState } from 'react';

type Params = {
  readonly isConnected: boolean;
};

type Result = {
  readonly isConnecting: boolean;
  readonly release: () => void;
};

export const useHeldConnect = ({ isConnected }: Params): Result => {
  const [isConnecting, setIsConnecting] = useState(!isConnected);
  if (!isConnected && !isConnecting) {
    setIsConnecting(true);
  }
  return { isConnecting, release: () => setIsConnecting(false) };
};
