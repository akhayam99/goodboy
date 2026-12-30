import type { ShortcutId } from './registry';

export const TERMINAL_TAB_IDS = [
  'terminal.prevTab',
  'terminal.nextTab',
  'terminal.tab1',
  'terminal.tab2',
  'terminal.tab3',
  'terminal.tab4',
  'terminal.tab5',
  'terminal.tab6',
  'terminal.tab7',
  'terminal.tab8',
  'terminal.tab9',
] as const satisfies ReadonlyArray<ShortcutId>;
