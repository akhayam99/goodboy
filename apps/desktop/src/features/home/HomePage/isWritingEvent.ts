import type { KeyboardEvent } from 'react';

type Params = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const WRITING =
  'textarea, input, select, [contenteditable="true"], [role="radiogroup"], [role="menu"]';

export const isWritingEvent = ({ event }: Params): boolean =>
  event.target instanceof Element && event.target.closest(WRITING) !== null;
