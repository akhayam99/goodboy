import type { ReactNode } from 'react';
import { ShellRailItem } from '@goodboy/ui';
import { navEntryToneOf } from '../../../shared/components/navEntryToneOf';
import type { RailRow } from '../../../shared/navigation/railRowOf';
import { openColumnDoor, type ColumnActions, type ColumnDoor } from './columnDoors';
import type { DoorSignal } from './doorSignal';
import { RailDoorArea } from './RailDoorArea';
import { railMarkOf } from './railMarkOf';
import { stagePlaceOfDoor } from './stagePlaceOfDoor';

type Props = {
  readonly door: ColumnDoor;
  readonly place: RailRow;
  readonly signal: DoorSignal | undefined;
  readonly actions: ColumnActions;
  readonly badge?: ReactNode;
};

export const RailDoor = ({ door, place, signal, actions, badge = null }: Props) => {
  const placeId = stagePlaceOfDoor({ id: door.id });
  const button = (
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
  const item =
    placeId === null ? (
      button
    ) : (
      <RailDoorArea placeId={placeId} title={door.label}>
        {button}
      </RailDoorArea>
    );
  if (badge === null) {
    return item;
  }
  return (
    <div className="relative flex w-full shrink-0">
      {item}
      <div className="absolute inset-y-0 right-1 flex items-center">{badge}</div>
    </div>
  );
};
