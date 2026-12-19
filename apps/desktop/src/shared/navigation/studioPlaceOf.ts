import type { StudioKind } from '../../store';
import type { ColumnPlace } from './columnPlace';

type StudioParams = {
  readonly studio: StudioKind;
};

export const studioPlaceOf = ({ studio }: StudioParams): ColumnPlace => {
  switch (studio) {
    case 'inbox':
      return 'inbox';
    case 'chat':
      return 'chat';
    case 'calendar':
      return 'calendar';
    case 'workspace':
      return 'workspacePage';
    case 'voice':
      return 'voice';
    case 'yourList':
      return 'yourList';
    case 'calendarMeeting':
      return 'calendarMeeting';
    case 'connections':
      return 'connections';
    case 'settings':
      return 'settings';
    case 'impact':
      return 'impact';
    case 'guide':
    case 'changelog':
      return 'help';
    case 'notifications':
      return 'notifications';
    case 'addWorkspace':
      return 'addWorkspace';
    default: {
      const unreachable: never = studio;
      return unreachable;
    }
  }
};
