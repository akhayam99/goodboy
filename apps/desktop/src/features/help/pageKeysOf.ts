import {
  SHORTCUT_IDS,
  SHORTCUTS,
  type ShortcutEntry,
  type ShortcutId,
} from '../../shared/keyboard/registry';
import type { ShortcutScope } from '../../shared/keyboard/shortcutScopes';
import type { ColumnPlace } from '../../shared/navigation/columnPlace';

type Params = {
  readonly place: ColumnPlace;
};

const scopesOf = ({ place }: Params): ReadonlyArray<ShortcutScope> => {
  switch (place) {
    case 'home':
      return ['workspaces'];
    case 'board':
      return ['overview'];
    case 'chat':
      return ['chatPage'];
    case 'calendar':
    case 'calendarMeeting':
      return ['calendarPage'];
    case 'team':
      return ['list'];
    case null:
      return ['composer', 'codeSession'];
    case 'inbox':
    case 'mail':
    case 'workspacePage':
    case 'connections':
    case 'impact':
    case 'settings':
    case 'notifications':
    case 'help':
    case 'new':
    case 'addWorkspace':
      return [];
    default: {
      const unreachable: never = place;
      return unreachable;
    }
  }
};

export const pageKeysOf = ({ place }: Params): ReadonlyArray<ShortcutId> => {
  const scopes = scopesOf({ place });
  return SHORTCUT_IDS.filter((id) => {
    const entry: ShortcutEntry = SHORTCUTS[id];
    return entry.scope !== undefined && scopes.includes(entry.scope);
  });
};
