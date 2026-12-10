import { IconButton } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { closeSessionCell } from '../../../shared/navigation/closeSessionCell';
import { NAMES } from '../../../shared/utils/names';

type Props = {
  readonly sessionId: SessionId;
};

export const SessionCloseButton = ({ sessionId }: Props) => {
  return (
    <IconButton
      icon={X}
      label={NAMES.closeSession}
      shortcut="app.close"
      size="xs"
      data-session-close=""
      onClick={() => closeSessionCell({ sessionId })}
    />
  );
};
