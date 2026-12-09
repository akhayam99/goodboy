import { useCallback, useEffect, useState } from 'react';
import { PORT_COMMAND_EVENT, PORT_FORCE_EVENT } from '../../../actions/kinds/port';
import { pidOfEvent } from '../../pidOfEvent';

type Params = {
  readonly pid: number | null;
  readonly isCommandOpen: boolean;
  readonly onShowCommand: () => void;
};

type RowRequests = {
  readonly isForceOpen: boolean;
  readonly closeForce: () => void;
};

export const useRowRequests = ({ pid, isCommandOpen, onShowCommand }: Params): RowRequests => {
  const [isForceOpen, setIsForceOpen] = useState(false);
  const closeForce = useCallback(() => setIsForceOpen(false), []);

  useEffect(() => {
    if (pid === null) {
      return;
    }
    const controller = new AbortController();
    window.addEventListener(
      PORT_FORCE_EVENT,
      (event) => {
        if (pidOfEvent({ event }) === pid) {
          setIsForceOpen(true);
        }
      },
      { signal: controller.signal },
    );
    window.addEventListener(
      PORT_COMMAND_EVENT,
      (event) => {
        if (pidOfEvent({ event }) === pid && !isCommandOpen) {
          onShowCommand();
        }
      },
      { signal: controller.signal },
    );
    return () => controller.abort();
  }, [pid, isCommandOpen, onShowCommand]);

  return { isForceOpen, closeForce };
};
