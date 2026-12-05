import type { ShortcutEntry } from './registry';

export const COMPOSER_SHORTCUTS = {
  'session.model': {
    combo: 'cmd+shift+KeyM',
    label: 'Model picker',
    plane: 'session',
    group: 'session',
    scope: 'composer',
  },
  'session.effort': {
    combo: 'cmd+shift+KeyE',
    label: 'Effort picker',
    plane: 'session',
    group: 'session',
    scope: 'composer',
  },
  'session.permissions': {
    combo: 'cmd+shift+KeyP',
    label: 'Initiative or edits picker',
    plane: 'session',
    group: 'session',
    scope: 'composer',
  },
} satisfies Record<string, ShortcutEntry>;
