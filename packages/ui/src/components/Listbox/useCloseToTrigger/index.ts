import { useCallback, useEffect, type RefObject } from 'react';
import type { DropdownController } from '../../../useDropdown';

type Params = {
  readonly dropdown: DropdownController;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly isBusy: boolean;
};

export const useCloseToTrigger = ({ dropdown, triggerRef, isBusy }: Params): (() => void) => {
  const closeToTrigger = useCallback(() => {
    dropdown.close();
    triggerRef.current?.focus();
  }, [dropdown, triggerRef]);

  useEffect(() => {
    if (isBusy && dropdown.open) {
      closeToTrigger();
    }
  }, [closeToTrigger, dropdown.open, isBusy]);

  return closeToTrigger;
};
