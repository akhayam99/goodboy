import { useEffect } from 'react';
import {
  AnchoredPopover,
  IconButton,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  useDropdown,
} from '@goodboy/ui';
import { Layers } from '@goodboy/ui/icons';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { useAppStore } from '../../../../store';
import { CalendarSources } from '../../connect/CalendarSources';
import { sourceNameOf } from '../../connect/sourceNameOf';

type Props = {
  readonly isOpenRequested: boolean;
  readonly onOpenHandled: () => void;
  readonly onAdd: () => void;
};

const EXPECTED_HEIGHT_PX = 480;

export const CalendarSourcesButton = ({ isOpenRequested, onOpenHandled, onAdd }: Props) => {
  const sources = useAppStore((state) => state.calendarSources);
  const dropdown = useDropdown({
    width: POPOVER_WIDTH_CLASS.studio,
    expectedWidth: POPOVER_WIDTH_PX.studio,
    expectedHeight: EXPECTED_HEIGHT_PX,
  });
  const { open: isOpen, toggle, close } = dropdown;
  const summary = joinFacts({
    facts: sources.map((source) => sourceNameOf({ source })),
  });

  useEffect(() => {
    if (!isOpenRequested) {
      return;
    }
    if (!isOpen) {
      toggle();
    }
    onOpenHandled();
  }, [isOpenRequested, isOpen, toggle, onOpenHandled]);

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Calendars"
      trigger={
        <IconButton
          icon={Layers}
          label="Calendars"
          tooltip={summary === '' ? 'Calendars' : `Calendars, ${summary}`}
          size="xs"
          aria-expanded={isOpen}
          onClick={toggle}
        />
      }
    >
      <CalendarSources
        onAdd={() => {
          close();
          onAdd();
        }}
      />
    </AnchoredPopover>
  );
};
