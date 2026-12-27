type Params = {
  readonly event: { readonly target: EventTarget | null };
};

const WRITING =
  'textarea, input, select, [contenteditable="true"], [role="radiogroup"], [role="menu"]';

export const isWritingEvent = ({ event }: Params): boolean =>
  event.target instanceof Element && event.target.closest(WRITING) !== null;
