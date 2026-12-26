import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
  readonly root: HTMLElement | null;
};

const PRINTABLE = /^[^\s]$/u;

export const noteKeyStepOf = ({ event, root }: Params): boolean => {
  const { target, key } = event;
  if (root === null || !(target instanceof HTMLElement) || event.nativeEvent.isComposing) {
    return false;
  }
  const box = document.querySelector<HTMLElement>('[data-note-box]');
  if (!target.matches('[data-note-row]')) {
    return false;
  }
  const isPlain = !event.metaKey && !event.ctrlKey && !event.altKey;
  if (isPlain && PRINTABLE.test(key)) {
    box?.focus();
    return false;
  }
  if (key !== 'ArrowDown' && key !== 'ArrowUp') {
    return false;
  }
  const rows = [...root.querySelectorAll<HTMLElement>('[data-note-row]')];
  const next = rows.indexOf(target) + (key === 'ArrowDown' ? 1 : -1);
  if (next < 0) {
    box?.focus();
    return true;
  }
  rows[Math.min(next, rows.length - 1)]?.focus();
  return true;
};
