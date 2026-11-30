import type { IconGlyph } from '@goodboy/ui/icons';
import type { ShortcutId } from '../../../shared/keyboard/registry';
import {
  DESTINATIONS,
  RAIL_ORDER,
  type DestinationGroup,
  type PlacedDestination,
} from '../../../shared/navigation/destinations';
import type { ColumnDoorId } from '../../../shared/navigation/columnPlace';
import { placeShortcutOf } from '../../../shared/navigation/placeShortcutOf';

export type ColumnDoor = {
  readonly id: ColumnDoorId;
  readonly label: string;
  readonly icon: IconGlyph;
  readonly group: DestinationGroup;
  readonly meaning: string;
  readonly shortcutId?: ShortcutId;
};

type DoorDestination = PlacedDestination & { readonly id: ColumnDoorId; readonly home: 'column' };

type DoorParams = {
  readonly destination: DoorDestination;
};

const doorOf = ({ destination }: DoorParams): ColumnDoor => {
  const shortcutId = placeShortcutOf({ id: destination.id });
  return {
    id: destination.id,
    label: destination.label,
    icon: destination.icon,
    group: destination.group,
    meaning: destination.meaning,
    ...(shortcutId !== undefined && { shortcutId }),
  };
};

const DOOR_DESTINATIONS = DESTINATIONS.filter(
  (destination): destination is DoorDestination => destination.home === 'column',
);

export const COLUMN_DOORS: ReadonlyArray<ColumnDoor> = RAIL_ORDER.flatMap((id) => {
  const destination = DOOR_DESTINATIONS.find((candidate) => candidate.id === id);
  return destination === undefined ? [] : [doorOf({ destination })];
});

export type ColumnActions = {
  readonly openHome: () => void;
  readonly openBoard: () => void;
  readonly openInbox: () => void;
  readonly openChat: () => void;
  readonly openWorkflows: () => void;
  readonly openNewChat: () => void;
  readonly openCalendar: () => void;
  readonly openConnections: () => void;
  readonly openMonitoring: () => void;
  readonly openImpact: () => void;
  readonly openSettings: () => void;
  readonly openChangelog: () => void;
  readonly openGuide: () => void;
};

type OpenDoorParams = {
  readonly id: ColumnDoorId;
  readonly actions: ColumnActions;
};

export const openColumnDoor = ({ id, actions }: OpenDoorParams): void => {
  switch (id) {
    case 'home':
      actions.openHome();
      return;
    case 'board':
      actions.openBoard();
      return;
    case 'inbox':
      actions.openInbox();
      return;
    case 'chat':
      actions.openChat();
      return;
    case 'workflows':
      actions.openWorkflows();
      return;
    case 'calendar':
      actions.openCalendar();
      return;
    case 'connections':
      actions.openConnections();
      return;
    case 'monitoring':
      actions.openMonitoring();
      return;
    case 'impact':
      actions.openImpact();
      return;
    default: {
      const unreachable: never = id;
      return unreachable;
    }
  }
};
