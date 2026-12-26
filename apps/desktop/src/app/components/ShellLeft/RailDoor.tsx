import { ShellRailItem } from '@goodboy/ui';
import { navEntryToneOf } from '../../../shared/components/navEntryToneOf';
import type { RailRow } from '../../../shared/navigation/railRowOf';
import { openColumnDoor, type ColumnActions, type ColumnDoor } from './columnDoors';
import type { DoorSignal } from './doorSignal';
import { railMarkOf } from './railMarkOf';

type Props = {
  readonly door: ColumnDoor;
  readonly place: RailRow;
  readonly signal: DoorSignal | undefined;
  readonly actions: ColumnActions;
};

export const RailDoor = ({ door, place, signal, actions }: Props) => (
  <ShellRailItem
    id={door.id}
    icon={door.icon}
    label={door.label}
    tooltip={`${door.label}. ${door.meaning}`}
    {...(door.shortcutId !== undefined && { shortcut: door.shortcutId })}
    tone={navEntryToneOf({ icon: door.icon })}
    mark={railMarkOf({ id: door.id, signal })}
    isCurrent={place === door.id}
    onSelect={() => openColumnDoor({ id: door.id, actions })}
  />
);
