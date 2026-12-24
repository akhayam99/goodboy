import { useState, type ReactNode } from 'react';
import type { ProviderId } from '@goodboy/types';
import { ProviderInlineConnect } from '../../../providers/components/ProviderInlineConnect';

type Params = {
  readonly providerId: ProviderId;
  readonly onDone: () => void;
};

type InlineSignIn = Readonly<{
  isConnecting: boolean;
  start: () => void;
  panel: ReactNode;
}>;

export const useInlineSignIn = ({ providerId, onDone }: Params): InlineSignIn => {
  const [isConnecting, setIsConnecting] = useState(false);
  return {
    isConnecting,
    start: () => setIsConnecting(true),
    panel: isConnecting ? (
      <ProviderInlineConnect
        providerId={providerId}
        onDone={() => {
          setIsConnecting(false);
          onDone();
        }}
      />
    ) : null,
  };
};
