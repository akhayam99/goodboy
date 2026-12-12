import {
  AnchoredPopover,
  Avatar,
  SHELL_RAIL_POPOVER,
  ShellRailItem,
  useDropdown,
} from '@goodboy/ui';
import type { ShellRailMark } from '@goodboy/ui';
import { CircleUser } from '@goodboy/ui/icons';
import { useAppStore } from '../../../store';
import { SETTING_PROFILE_NAME } from '../../../features/settings/settings';
import { useHasUnseenRelease } from '../../../features/changelog/hooks/useHasUnseenRelease';
import { useHasBugReportDraft } from '../../../features/bug-report/hooks/useHasBugReportDraft';
import { ProfileMenu } from './ProfileMenu';

const NO_NAME = 'Set name';

type MarkParams = {
  readonly hasUnseenRelease: boolean;
  readonly hasDraft: boolean;
};

const profileMarkOf = ({ hasUnseenRelease, hasDraft }: MarkParams): ShellRailMark | null => {
  if (hasUnseenRelease) {
    return { kind: 'dot', name: 'new release notes' };
  }
  return hasDraft ? { kind: 'dot', name: 'draft saved' } : null;
};

export const ProfileRow = () => {
  const name = useAppStore((state) => state.settings[SETTING_PROFILE_NAME] ?? '').trim();
  const saveSetting = useAppStore((state) => state.saveSetting);
  const hasUnseenRelease = useHasUnseenRelease();
  const hasDraft = useHasBugReportDraft();
  const dropdown = useDropdown({
    ...SHELL_RAIL_POPOVER,
    width: 'w-60',
    expectedWidth: 240,
    expectedHeight: 360,
  });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Profile"
      anchorClassName="w-full"
      trigger={
        <ShellRailItem
          id="profile"
          icon={CircleUser}
          leading={<Avatar url={null} alt="" initialsSource={name} initialsCount={2} look="tone" />}
          label={name === '' ? NO_NAME : name}
          tooltip="Your name"
          mark={profileMarkOf({ hasUnseenRelease, hasDraft })}
          hasPopup="dialog"
          isExpanded={dropdown.open}
          onSelect={dropdown.toggle}
        />
      }
    >
      <ProfileMenu
        name={name}
        onSaveName={(next) => void saveSetting(SETTING_PROFILE_NAME, next)}
        onClose={dropdown.close}
      />
    </AnchoredPopover>
  );
};
