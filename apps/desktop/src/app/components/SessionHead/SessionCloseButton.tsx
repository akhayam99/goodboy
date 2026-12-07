import { IconButton } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { NAMES } from '../../../shared/utils/names';

type Props = {
  readonly sessionId: SessionId;
};

export const SessionCloseButton = ({ sessionId }: Props) => {
  const closeSession = useAppStore((state) => state.closeSession);
  return (
    <IconButton
      icon={X}
      label={NAMES.closeSession}
      shortcut="app.close"
      size="xs"
      data-session-close=""
      onClick={() => closeSession({ sessionId })}
    />
  );
};
