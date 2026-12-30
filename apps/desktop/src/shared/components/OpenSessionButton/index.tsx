import type { SessionId } from '@goodboy/types';
import { Button, ICON_SIZE, type ButtonSize, type ButtonVariant } from '@goodboy/ui';
import { MessagesSquare } from '@goodboy/ui/icons';
import { useOpenSession } from '../../hooks/useOpenSession';

type Props = {
  readonly sessionId: SessionId;
  readonly onOpened?: () => void;
  readonly label?: string;
  readonly size?: ButtonSize;
  readonly variant?: ButtonVariant;
};

export const OpenSessionButton = ({
  sessionId,
  onOpened,
  label = 'Open session',
  size = 'sm',
  variant,
}: Props) => {
  const openSession = useOpenSession();
  return (
    <Button
      size={size}
      variant={variant}
      className="min-w-0 max-w-full"
      onClick={() => openSession({ sessionId, onOpened })}
    >
      <MessagesSquare size={ICON_SIZE.control} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">{label}</span>
    </Button>
  );
};
