import type { KeyboardEvent } from 'react';
import { hearsKeys } from '../../../../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly isActive: boolean;
  readonly suggestions: ReadonlyArray<string> | null;
  readonly onToggleSuggestion: (suggestion: string) => void;
  readonly onToggleCustomField: () => void;
  readonly onSubmit: () => void;
};

export const questionCardKeyDownOf =
  ({ isActive, suggestions, onToggleSuggestion, onToggleCustomField, onSubmit }: Params) =>
  (event: KeyboardEvent<HTMLElement>): void => {
    if (!isActive || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
      return;
    }
    if (!hearsKeys({ state: useAppStore.getState(), element: event.currentTarget })) {
      return;
    }
    if (/^[1-9]$/.test(event.key) && suggestions !== null) {
      const index = Number(event.key) - 1;
      const suggestion = suggestions[index];
      if (suggestion !== undefined) {
        event.preventDefault();
        onToggleSuggestion(suggestion);
        return;
      }
      if (index === suggestions.length) {
        event.preventDefault();
        onToggleCustomField();
      }
      return;
    }
    if (event.key !== 'Enter') {
      return;
    }
    const role = target instanceof HTMLElement ? target.getAttribute('role') : null;
    const isOptionButton = role === 'radio' || role === 'checkbox';
    if (target instanceof HTMLButtonElement && !isOptionButton) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      return;
    }
    onSubmit();
  };
