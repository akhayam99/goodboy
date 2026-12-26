import { EmptyState } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import type { MountId } from '@goodboy/types';
import { useIsRequestHeld } from '../../../hooks/useIsRequestHeld';

type Props = {
  readonly mountId: MountId | null;
  readonly icon: IconGlyph;
  readonly description?: string;
};

const HELD = "GitLab wants every comment resolved, and one that isn't on a line is still open.";

export const NoOpenComments = ({ mountId, icon, description }: Props) => {
  const isHeld = useIsRequestHeld({ mountId });
  const said = isHeld ? HELD : description;
  return (
    <EmptyState
      size="page"
      icon={icon}
      title={isHeld ? 'No open comments on files' : 'No open comments'}
      {...(said !== undefined && { description: said })}
    />
  );
};
