import { MenuList, type MenuEntry } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../shared/components/conceptIcons';
import { SHORTCUTS, formatCombo, platformCombo } from '../../shared/keyboard/registry';
import { HELP_PLACE } from '../../shared/navigation/destinations';
import { NAMES } from '../../shared/utils/names';
import { openReportSheet } from '../bug-report/openReportSheet';
import { openSettings } from '../settings/openSettings';

type Props = {
  readonly onOpenGuide: () => void;
  readonly onOpenChangelog: () => void;
  readonly onClose: () => void;
};

type HintParams = {
  readonly id: 'settings.shortcuts' | 'report.open';
};

const hintOf = ({ id }: HintParams): string => formatCombo(platformCombo({ entry: SHORTCUTS[id] }));

export const HelpMenuList = ({ onOpenGuide, onOpenChangelog, onClose }: Props) => {
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'guide',
      label: NAMES.guide,
      icon: CONCEPT_ICONS.guide,
      onSelect: onOpenGuide,
    },
    {
      kind: 'item',
      key: 'whats-new',
      label: NAMES.whatsNew,
      icon: CONCEPT_ICONS.changelog,
      onSelect: onOpenChangelog,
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
  return <MenuList label={HELP_PLACE.label} entries={entries} onClose={onClose} />;
};
