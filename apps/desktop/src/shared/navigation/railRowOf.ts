import type { ColumnDoorId, ColumnPlace } from './columnPlace';

export type RailRow = ColumnDoorId | 'workspace' | 'new' | 'session' | 'settings';

type Params = {
  readonly place: ColumnPlace;
  readonly isSessionListed: boolean;
};

export const railRowOf = ({ place, isSessionListed }: Params): RailRow => {
  switch (place) {
    case null:
      return isSessionListed ? 'session' : 'workspace';
    case 'yourList':
    case 'calendarMeeting':
      return 'calendar';
    case 'home':
    case 'impact':
    case 'help':
    case 'mail':
    case 'notifications':
    case 'addWorkspace':
      return 'workspace';
    case 'board':
    case 'calendar':
    case 'chat':
    case 'connections':
    case 'inbox':
    case 'new':
    case 'settings':
    case 'workspacePage':
      return place;
    default: {
      const unreachable: never = place;
      return unreachable;
    }
  }
};
