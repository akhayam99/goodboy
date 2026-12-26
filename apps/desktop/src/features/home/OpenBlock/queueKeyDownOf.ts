import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const STEP: Readonly<Partial<Record<string, number>>> = { ArrowDown: 1, ArrowUp: -1 };

export const queueKeyDownOf = ({ event }: Params): void => {
  const step = STEP[event.key];
  if (step === undefined || event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('li button')];
  const at = rows.findIndex((row) => row === document.activeElement);
  const next = rows[at + step];
  if (at < 0 || next === undefined) {
    return;
  }
  event.preventDefault();
  next.focus();
};
