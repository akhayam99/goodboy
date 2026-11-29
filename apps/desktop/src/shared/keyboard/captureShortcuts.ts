import type { ShortcutEntry } from './registry';

export const CAPTURE_SHORTCUTS = {
  'capture.open': {
    combo: 'cmd+shift+KeyK',
    offMacCombo: 'ctrl+shift+KeyK',
    label: 'Jot a todo, note or reminder',
    plane: 'session',
    group: 'general',
  },
} as const satisfies Readonly<Record<string, ShortcutEntry>>;
