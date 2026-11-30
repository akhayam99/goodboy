import {
  AnchoredPopover,
  MenuList,
  SHELL_RAIL_POPOVER,
  ShellRailItem,
  useDropdown,
  type MenuEntry,
  type ShellRailMark,
} from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { SHORTCUTS, formatCombo, platformCombo } from '../../../shared/keyboard/registry';
import { HELP_PLACE } from '../../../shared/navigation/destinations';
import { NAMES } from '../../../shared/utils/names';
import { useHasUnseenRelease } from '../../../features/changelog/hooks/useHasUnseenRelease';
import { openReportSheet } from '../../../features/bug-report/openReportSheet';
import { useHasBugReportDraft } from '../../../features/bug-report/hooks/useHasBugReportDraft';
import { openSettings } from '../../../features/settings/openSettings';
import type { ColumnActions } from './columnDoors';
import { RailSignature } from './RailSignature';

type Props = {
  readonly actions: ColumnActions;
};

type HintParams = {
  readonly id: 'settings.shortcuts' | 'report.open';
};

const DRAFT_MARK: ShellRailMark = { kind: 'dot', name: 'draft saved' };

const HELP_TOOLTIP = `${HELP_PLACE.label}. ${HELP_PLACE.meaning}`;

const hintOf = ({ id }: HintParams): string => formatCombo(platformCombo({ entry: SHORTCUTS[id] }));

export const HelpMenu = ({ actions }: Props) => {
  const hasUnseenRelease = useHasUnseenRelease();
  const hasDraft = useHasBugReportDraft();
  const dropdown = useDropdown({ ...SHELL_RAIL_POPOVER, width: 'w-60', expectedHeight: 180 });
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'guide',
      label: NAMES.guide,
      icon: CONCEPT_ICONS.guide,
      onSelect: actions.openGuide,
    },
    {
      kind: 'item',
      key: 'whats-new',
      label: NAMES.whatsNew,
      icon: CONCEPT_ICONS.changelog,
      onSelect: actions.openChangelog,
    },
    {
      kind: 'item',
      key: 'shortcuts',
      label: NAMES.keyboardShortcuts,
      icon: CONCEPT_ICONS.shortcuts,
      hint: hintOf({ id: 'settings.shortcuts' }),
      onSelect: () => openSettings({ scope: 'app', section: 'shortcuts', door: true }),
    },
    {
      kind: 'item',
      key: 'report',
      label: SHORTCUTS['report.open'].label,
      icon: CONCEPT_ICONS.reportIssue,
      hint: hintOf({ id: 'report.open' }),
      onSelect: () => openReportSheet(),
    },
  ];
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
      <MenuList label={HELP_PLACE.label} entries={entries} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
