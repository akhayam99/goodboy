import type { ShortcutFamily } from './registry';

export const SHORTCUT_FAMILY_LABEL: Readonly<Record<ShortcutFamily, string>> = {
  'workspace-digit': 'Go to workspace 1 to 9',
  'terminal-tab-digit': 'Go to terminal tab 1 to 9',
  'place-digit': 'Go to place 1 to 9, in rail order',
};
