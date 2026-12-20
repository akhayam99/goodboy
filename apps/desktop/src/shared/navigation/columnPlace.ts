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
  | 'voice'
  | FootDestinationId
  | RailDestinationId
>;

export type ColumnPlace =
  | ColumnDoorId
  | 'home'
  | 'voice'
  | 'impact'
  | 'yourList'
  | 'calendarMeeting'
  | 'new'
  | 'settings'
  | 'help'
  | 'notifications'
  | 'addWorkspace'
  | null;

type Params = {
  readonly hasSession: boolean;
  readonly isDraftShown: boolean;
  readonly isBoardShown: boolean;
  readonly studio: StudioKind | null;
};

export const columnPlaceOf = ({
  hasSession,
  isDraftShown,
  isBoardShown,
  studio,
}: Params): ColumnPlace => {
  if (studio !== null) {
    return studioPlaceOf({ studio });
  }
  if (isDraftShown) {
    return 'new';
  }
  if (isBoardShown) {
    return 'board';
  }
  return hasSession ? null : 'home';
};

const STUDIO_OVER_SESSION: ReadonlySet<ColumnPlace> = new Set<ColumnPlace>([
  'inbox',
  'chat',
  'calendar',
  'workspacePage',
  'voice',
  'yourList',
  'calendarMeeting',
  'connections',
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
