import type { StudioKind } from '../../store';
import type { DestinationId, FootDestinationId, RailDestinationId } from './destinations';
import { studioPlaceOf } from './studioPlaceOf';

export type ColumnDoorId = Exclude<
  DestinationId,
  | 'notifications'
  | 'yourList'
  | 'home'
  | 'workflows'
  | 'impact'
  | 'monitoring'
  | FootDestinationId
  | RailDestinationId
>;

export type ColumnPlace =
  | ColumnDoorId
  | 'home'
  | 'workflows'
  | 'impact'
  | 'monitoring'
  | 'yourList'
  | 'calendarMeeting'
  | RailDestinationId
  | 'new'
  | 'settings'
  | 'help'
  | 'notifications'
  | 'addWorkspace'
  | null;

type Params = {
  readonly hasSession: boolean;
  readonly isDraftShown: boolean;
  readonly isHomeShown: boolean;
  readonly studio: StudioKind | null;
};

export const columnPlaceOf = ({
  hasSession,
  isDraftShown,
  isHomeShown,
  studio,
}: Params): ColumnPlace => {
  if (studio !== null) {
    return studioPlaceOf({ studio });
  }
  if (isDraftShown) {
    return 'new';
  }
  if (isHomeShown) {
    return 'home';
  }
  return hasSession ? null : 'board';
};

const STUDIO_OVER_SESSION: ReadonlySet<ColumnPlace> = new Set<ColumnPlace>([
  'inbox',
  'chat',
  'calendar',
  'yourList',
  'calendarMeeting',
  'connections',
  'workflows',
  'terminal',
  'browser',
  'monitoring',
  'impact',
  'help',
  'notifications',
  'addWorkspace',
]);

type StudioOverSessionParams = {
  readonly place: ColumnPlace;
};

export const isStudioOverSession = ({ place }: StudioOverSessionParams): boolean =>
  STUDIO_OVER_SESSION.has(place);
