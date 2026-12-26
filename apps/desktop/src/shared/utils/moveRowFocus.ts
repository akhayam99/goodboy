import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const STEP_OF_KEY: ReadonlyMap<string, number> = new Map([
  ['ArrowDown', 1],
  ['ArrowUp', -1],
]);

export const moveRowFocus = ({ event }: Params): void => {
  const step = STEP_OF_KEY.get(event.key);
  if (step === undefined) {
    return;
  }
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('button')];
  const from = rows.findIndex((row) => row === document.activeElement);
  event.preventDefault();
  rows[Math.min(Math.max(from + step, 0), rows.length - 1)]?.focus();
};
