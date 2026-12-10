import type { ShortcutId } from '../../shared/keyboard/registry';

export const PAGE_KEY_IDS = [
  'browser.address',
  'browser.newTab',
  'browser.closeTab',
  'browser.reopenTab',
  'browser.prevTab',
  'browser.nextTab',
  'browser.pin',
  'browser.sendToAgent',
  'find.view',
  'search.open',
  'browser.console',
  'browser.pick',
  'palette.open',
  'capture.open',
] as const satisfies ReadonlyArray<ShortcutId>;
