import { useMemo } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { EMPTY_ARRAY, useAppStore } from '../../../store';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { hiddenRowsOf } from '../hiddenRowsOf';
import { CalendarMoreList } from './CalendarPage/CalendarMoreList';

type Props = {
  readonly keys: ReadonlyArray<string>;
  readonly onPick: (id: string) => void;
  readonly onClose: () => void;
};

export const CalendarMoreDrawer = ({ keys, onPick, onClose }: Props) => {
  const roles = useAppStore((state) => state.calendarRoles);
  const liveEvents = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const cancelled = useAppStore((state) => state.calendarDay?.cancelled ?? EMPTY_ARRAY);
  const rows = useMemo(
    () => hiddenRowsOf({ events: [...liveEvents, ...cancelled], roles, keys }),
    [liveEvents, cancelled, roles, keys],
  );
  return (
    <DrawerFrame title="More at this time" icon={CONCEPT_ICONS.calendar} onClose={onClose}>
      {rows.length === 0 ? (
        <p role="status" className="px-4 py-3 text-meta text-muted-foreground">
          These meetings left the days on screen.
        </p>
      ) : (
        <CalendarMoreList rows={rows} onPick={onPick} />
      )}
    </DrawerFrame>
  );
};
