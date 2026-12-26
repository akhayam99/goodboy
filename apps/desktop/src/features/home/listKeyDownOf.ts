import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const STEP: Readonly<Partial<Record<string, number>>> = { ArrowDown: 1, ArrowUp: -1 };

export const listKeyDownOf = ({ event }: Params): void => {
  const step = STEP[event.key];
  if (step === undefined || event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('li button')];
  const next = rows[rows.findIndex((row) => row === document.activeElement) + step];
  if (next === undefined || !rows.some((row) => row === document.activeElement)) {
    return;
  }
  event.preventDefault();
  next.focus();
};
