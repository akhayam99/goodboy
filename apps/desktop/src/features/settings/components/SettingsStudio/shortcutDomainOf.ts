import { SHORTCUTS } from '../../../../shared/keyboard/registry';
import type { ShortcutEntry, ShortcutId } from '../../../../shared/keyboard/registry';
import type { ShortcutDomain } from './shortcutDomains';

type Params = {
  readonly id: ShortcutId;
};

export const shortcutDomainOf = ({ id }: Params): ShortcutDomain => {
  const entry: ShortcutEntry = SHORTCUTS[id];
  if (id === 'terminal.run') {
    return 'everywhere';
  }
  if (id.startsWith('terminal.') && entry.scope !== undefined) {
    return 'terminal';
  }
  if (entry.family === 'place-digit') {
    return 'pages';
  }
  if (id.startsWith('browser.')) {
    return 'sessions';
  }
  if (entry.group === 'review' || entry.group === 'diff') {
    return 'review';
  }
  if (entry.group === 'window') {
    return 'windows';
  }
  if (entry.group === 'lists' || entry.group === 'selection' || entry.scope === 'calendarPage') {
    return 'lists';
  }
  if (
    entry.group === 'session' ||
    entry.group === 'views' ||
    id.startsWith('session.') ||
    id.startsWith('chat.')
  ) {
    return 'sessions';
  }
  return 'everywhere';
};
