import type { IconGlyph } from '@goodboy/ui/icons';
import type { ShortcutId } from '../../../shared/keyboard/registry';
import {
  DESTINATIONS,
  RAIL_ORDER,
  type DestinationGroup,
  type PlacedDestination,
  type RailBand,
} from '../../../shared/navigation/destinations';
import type { ColumnDoorId } from '../../../shared/navigation/columnPlace';
import { placeShortcutOf } from '../../../shared/navigation/placeShortcutOf';

export type ColumnDoor = {
  readonly id: ColumnDoorId;
  readonly label: string;
  readonly icon: IconGlyph;
  readonly group: DestinationGroup;
  readonly band: RailBand;
  readonly meaning: string;
  readonly shortcutId?: ShortcutId;
};

type DoorDestination = PlacedDestination & { readonly id: ColumnDoorId; readonly home: 'column' };

type DoorParams = {
  readonly destination: DoorDestination;
  readonly band: RailBand;
};

const doorOf = ({ destination, band }: DoorParams): ColumnDoor => {
  const shortcutId = placeShortcutOf({ id: destination.id });
  return {
    id: destination.id,
    label: destination.label,
    icon: destination.icon,
    group: destination.group,
    band,
    meaning: destination.meaning,
    ...(shortcutId !== undefined && { shortcutId }),
  };
};

const DOOR_DESTINATIONS = DESTINATIONS.filter(
  (destination): destination is DoorDestination => destination.home === 'column',
);

export const COLUMN_DOORS: ReadonlyArray<ColumnDoor> = RAIL_ORDER.flatMap(({ id, band }) => {
  const destination = DOOR_DESTINATIONS.find((candidate) => candidate.id === id);
  return destination === undefined ? [] : [doorOf({ destination, band })];
});

export type ColumnActions = {
  readonly openHome: () => void;
  readonly openBoard: () => void;
  readonly openInbox: () => void;
  readonly openChat: () => void;
  readonly openNewChat: () => void;
  readonly openMail: () => void;
  readonly openTeam: () => void;
  readonly openCalendar: () => void;
  readonly openWorkspacePage: () => void;
  readonly openConnections: () => void;
  readonly openSettings: () => void;
  readonly openChangelog: () => void;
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
    case 'mail':
      actions.openMail();
      return;
    case 'team':
      actions.openTeam();
      return;
    case 'calendar':
      actions.openCalendar();
      return;
    case 'workspacePage':
      actions.openWorkspacePage();
      return;
    case 'connections':
      actions.openConnections();
      return;
    default: {
      const unreachable: never = id;
      return unreachable;
    }
  }
};
