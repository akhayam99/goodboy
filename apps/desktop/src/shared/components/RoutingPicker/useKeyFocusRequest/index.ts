import { useEffect, useState } from 'react';
import type { FocusRequest } from '../FocusRequest';

type Params = {
  readonly openEvent: string | undefined;
  readonly effortEvent: string | undefined;
  readonly isDisabled: boolean;
  readonly isOpen: boolean;
  readonly toggle: () => void;
};

export const useKeyFocusRequest = ({
  openEvent,
  effortEvent,
  isDisabled,
  isOpen,
  toggle,
}: Params): FocusRequest => {
  const [request, setRequest] = useState<FocusRequest>({ group: 'Model', nonce: 0 });

  useEffect(() => {
    if (openEvent == null) {
      return;
    }
    const onModel = () => setRequest(({ nonce }) => ({ group: 'Model', nonce: nonce + 1 }));
    window.addEventListener(openEvent, onModel);
    return () => window.removeEventListener(openEvent, onModel);
  }, [openEvent]);

  useEffect(() => {
    if (effortEvent == null || isDisabled) {
      return;
    }
    const onEffort = () => {
      setRequest(({ nonce }) => ({ group: 'Effort', nonce: nonce + 1 }));
      if (!isOpen) {
        toggle();
      }
    };
    window.addEventListener(effortEvent, onEffort);
    return () => window.removeEventListener(effortEvent, onEffort);
  }, [effortEvent, isDisabled, isOpen, toggle]);

  return request;
};
