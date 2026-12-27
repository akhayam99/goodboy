import { ShellRailItem } from '@goodboy/ui';
import { navEntryToneOf } from '../../../shared/components/navEntryToneOf';
import type { RailRow } from '../../../shared/navigation/railRowOf';
import { openWorkspacePage } from '../../../features/workspace/openWorkspacePage';
import { openColumnDoor, type ColumnActions, type ColumnDoor } from './columnDoors';
import type { DoorSignal } from './doorSignal';
import { railMarkOf } from './railMarkOf';

type Props = {
  readonly door: ColumnDoor;
  readonly place: RailRow;
  readonly signal: DoorSignal | undefined;
  readonly actions: ColumnActions;
};

export const RailDoor = ({ door, place, signal, actions }: Props) => {
  const isBehind = door.id === 'workspacePage' && signal !== undefined;
  const meaning = `${door.label}. ${door.meaning}`;
  return (
    <ShellRailItem
      id={door.id}
      icon={door.icon}
      label={door.label}
      tooltip={isBehind ? `${signal.fact}. ${meaning}` : meaning}
      {...(door.shortcutId !== undefined && { shortcut: door.shortcutId })}
      tone={navEntryToneOf({ icon: door.icon })}
      mark={railMarkOf({ id: door.id, signal })}
      isCurrent={place === door.id}
      canReselect={isBehind}
      onSelect={() =>
        isBehind
          ? openWorkspacePage({ section: 'projects' })
          : openColumnDoor({ id: door.id, actions })
      }
    />
  );
};
