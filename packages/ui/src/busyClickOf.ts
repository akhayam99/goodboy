import type { MouseEventHandler } from 'react';

type BusyClickParams<Target extends HTMLElement> = {
  readonly isBusy: boolean;
  readonly onClick: MouseEventHandler<Target> | undefined;
};

export const busyClickOf = <Target extends HTMLElement>({
  isBusy,
  onClick,
}: BusyClickParams<Target>): MouseEventHandler<Target> | undefined => {
  if (!isBusy) {
    return onClick;
  }
  return (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
};
