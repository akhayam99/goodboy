import { Avatar, ShellRailItem } from '@goodboy/ui';
import { CircleUser } from '@goodboy/ui/icons';
import { openWorkspacePage } from '../../../features/workspace/openWorkspacePage';
import { useProfileName } from '../../../features/settings/hooks/useProfileName';

const NO_NAME = 'About you';

export const ProfileRow = () => {
  const { name } = useProfileName();
  return (
    <ShellRailItem
      id="profile"
      icon={CircleUser}
      leading={<Avatar url={null} alt="" initialsSource={name} initialsCount={2} look="tone" />}
      label={name === '' ? NO_NAME : name}
      tooltip="About you"
      onSelect={() => openWorkspacePage({ section: 'about-you' })}
    />
  );
};
