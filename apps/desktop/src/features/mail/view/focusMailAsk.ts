const ASK_FIELD = '[data-dock-ask] input';

export const focusMailAsk = (): void =>
  document.querySelector<HTMLInputElement>(ASK_FIELD)?.focus();
