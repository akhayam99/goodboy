import type { ConnectionState } from './connectionState';

export const connectedStateOf = (): ConnectionState => ({
  word: 'Connected',
  tone: null,
  wordTone: 'success',
  reason: null,
  setupVerb: null,
  note: null,
  repair: null,
  isChecking: false,
});
