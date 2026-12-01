import {
  AnchoredPopover,
  SHELL_RAIL_POPOVER,
  ShellRailItem,
  useDropdown,
  type ShellRailMark,
} from '@goodboy/ui';
import { HELP_PLACE } from '../../../shared/navigation/destinations';
import { HelpMenuList } from '../../../features/actions/HelpMenuList';
import { useHasUnseenRelease } from '../../../features/changelog/hooks/useHasUnseenRelease';
import { useHasBugReportDraft } from '../../../features/bug-report/hooks/useHasBugReportDraft';
import type { ColumnActions } from './columnDoors';
import { RailSignature } from './RailSignature';

type Props = {
  readonly actions: ColumnActions;
};

const DRAFT_MARK: ShellRailMark = { kind: 'dot', name: 'draft saved' };

const HELP_TOOLTIP = `${HELP_PLACE.label}. ${HELP_PLACE.meaning}`;

export const HelpMenu = ({ actions }: Props) => {
  const hasUnseenRelease = useHasUnseenRelease();
  const hasDraft = useHasBugReportDraft();
  const dropdown = useDropdown({ ...SHELL_RAIL_POPOVER, width: 'w-60', expectedHeight: 180 });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="w-full"
      trigger={
        <ShellRailItem
          id="help"
          icon={RailSignature}
          label={hasUnseenRelease ? `${HELP_PLACE.label}, new release notes` : HELP_PLACE.label}
          word={HELP_PLACE.label}
          tooltip={HELP_TOOLTIP}
          mark={hasDraft ? DRAFT_MARK : null}
          hasPopup="menu"
          isExpanded={dropdown.open}
          onSelect={dropdown.toggle}
        />
      }
    >
      <HelpMenuList
        onOpenGuide={actions.openGuide}
        onOpenChangelog={actions.openChangelog}
        onClose={dropdown.close}
      />
    </AnchoredPopover>
  );
};
