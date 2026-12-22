import type { KeyboardEventHandler } from 'react';

type BusyKeyDownParams<Target extends HTMLElement> = {
  readonly isBusy: boolean;
  readonly onKeyDown: KeyboardEventHandler<Target> | undefined;
};

export const busyKeyDownOf = <Target extends HTMLElement>({
  isBusy,
  onKeyDown,
}: BusyKeyDownParams<Target>): KeyboardEventHandler<Target> | undefined => {
  if (!isBusy) {
    return onKeyDown;
  }
  return (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onKeyDown?.(event);
  };
};
