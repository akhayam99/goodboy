import type { ReactNode } from 'react';
import {
  AnchoredPopover,
  BUSY_MARKED,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  MenuTriggerButton,
  cn,
  type MenuEntry,
  type MenuTriggerSize,
  useDockPanelMenuClaim,
  useDropdown,
} from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { ActionListOf, ActionMenuBehavior, ActionViewing, ObjectTarget } from '../../types';
import type { OnArm } from '../../../../shared/components/HeaderConfirm/armedAction';
import { useObjectRun } from '../../hooks/useObjectRun';
import type { RelatedMenu } from '../../relatedMenu';
import { ObjectOverflowList } from './ObjectOverflowList';

const NO_OMISSIONS: ReadonlyArray<string> = [];
const NO_ENTRIES: ReadonlyArray<MenuEntry> = [];
const NO_PANEL_OMISSIONS: ReadonlySet<string> = new Set();

export type ObjectOverflowMenuProps = ObjectOverflowTriggerProps & {
  readonly hideWhenEmpty?: boolean;
  readonly minEntries?: number;
};

export type ObjectOverflowTriggerProps = ActionMenuBehavior & {
  readonly target: ObjectTarget;
  readonly label: string;
  readonly tooltip?: string;
  readonly trigger?: ReactNode;
  readonly lead?: ReactNode;
  readonly triggerClassName?: string;
  readonly size?: MenuTriggerSize;
  readonly align?: 'left' | 'right';
  readonly side?: 'bottom' | 'right';
  readonly anchorKey?: string | null;
  readonly omit?: ReadonlyArray<string>;
  readonly omitPanel?: ReadonlySet<string>;
  readonly only?: ReadonlyArray<string> | null;
  readonly relabel?: ReadonlyMap<string, string> | null;
  readonly onlyOf?: ActionListOf;
  readonly viewing?: ActionViewing | null;
  readonly disabled?: boolean;
  readonly leading?: ReadonlyArray<MenuEntry> | undefined;
  readonly footer?: ReadonlyArray<MenuEntry>;
  readonly onOpen?: () => void;
  readonly onArm?: OnArm;
  readonly related?: RelatedMenu | null;
};

export const ObjectOverflowTrigger = ({
  target,
  label,
  tooltip,
  trigger,
  lead,
  triggerClassName,
  size = 'compact',
  align = 'right',
  side = 'bottom',
  anchorKey = null,
  omit = NO_OMISSIONS,
  omitPanel = NO_PANEL_OMISSIONS,
  only = null,
  relabel = null,
  onlyOf,
  disabled = false,
  viewing = null,
  leading = NO_ENTRIES,
  footer = NO_ENTRIES,
  onOpen,
  onArm,
  onPreview,
  track,
  isHeld,
  related = null,
}: ObjectOverflowTriggerProps) => {
  const panelEntries = useDockPanelMenuClaim();
  const isRunning = useObjectRun({ target }) !== null;
  const isBusy = isRunning && !disabled;
  const dropdown = useDropdown({
    disabled,
    side,
    align: align === 'right' ? 'end' : 'start',
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 320,
    expectedWidth: 240,
  });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <MenuTriggerButton
          label={label}
          tooltip={tooltip}
          isOpen={dropdown.open}
          size={size}
          disabled={disabled}
          isBusy={isBusy}
          className={isBusy ? cn(triggerClassName, BUSY_MARKED) : triggerClassName}
          onClick={(event) => {
            event.stopPropagation();
            onOpen?.();
            dropdown.toggle();
          }}
        >
          {trigger ?? (
            <CONCEPT_ICONS.more
              size={size === 'control' ? ICON_SIZE.control : ICON_SIZE.row}
              aria-hidden
            />
          )}
        </MenuTriggerButton>
      }
    >
      {lead === undefined ? null : (
        <div data-menu-lead="" className="p-2">
          {lead}
        </div>
      )}
      <ObjectOverflowList
        target={target}
        label={label}
        anchorKey={anchorKey}
        omit={omit}
        only={only}
        relabel={relabel}
        onlyOf={onlyOf}
        viewing={viewing}
        onClose={dropdown.close}
        onArm={onArm}
        onPreview={onPreview}
        track={track}
        isHeld={isHeld}
        related={related}
        leading={leading}
        trailing={[...footer, ...panelEntries.filter((entry) => !omitPanel.has(entry.key))]}
      />
    </AnchoredPopover>
  );
};
