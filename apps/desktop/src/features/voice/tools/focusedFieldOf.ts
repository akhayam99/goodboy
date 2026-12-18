import type { FocusedFieldKind } from './look/lookScreen';

const TEXT_TAGS: ReadonlySet<string> = new Set(['INPUT', 'TEXTAREA']);

export const focusedFieldOf = (): FocusedFieldKind => {
  if (typeof document === 'undefined') {
    return 'none';
  }
  const active = document.activeElement;
  if (active === null) {
    return 'none';
  }
  if (active.closest('.xterm') !== null) {
    return 'terminal';
  }
  const isEditable = active instanceof HTMLElement && active.isContentEditable;
  return TEXT_TAGS.has(active.tagName) || isEditable ? 'text' : 'none';
};
