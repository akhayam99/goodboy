import { TerminalSquare, X } from '@goodboy/ui/icons';
import { ConfirmPopover, ICON_SIZE, IconButton } from '@goodboy/ui';

type Props = {
  readonly name: string;
  readonly isBusy: boolean;
  readonly isArmed: boolean;
  readonly command: string | null;
  readonly size?: 'xs' | 'sm';
  readonly onClose: () => void;
  readonly onArm: () => void;
  readonly onDisarm: () => void;
};

type ButtonParams = {
  readonly onClick: () => void;
};

export const CloseTerminal = ({
  name,
  isBusy,
  isArmed,
  command,
  size = 'sm',
  onClose,
  onArm,
  onDisarm,
}: Props) => {
  const label = `Close ${name}`;
  const button = ({ onClick }: ButtonParams) => (
    <IconButton
      icon={X}
      label={label}
      size={size}
      onClick={onClick}
      className="shrink-0 text-faint-foreground hover:text-foreground aria-expanded:text-foreground"
    />
  );

  if (!isBusy) {
    return button({ onClick: onClose });
  }

  return (
    <ConfirmPopover
      role="danger"
      icon={<TerminalSquare size={ICON_SIZE.row} aria-hidden />}
      title={`${name} is running. Close it?`}
      {...(command !== null && command !== name && { description: command })}
      align="start"
      confirmLabel="Close"
      cancelLabel="Keep"
      isOpen={isArmed}
      onCancel={onDisarm}
      onConfirm={() => {
        onDisarm();
        onClose();
      }}
      trigger={() => button({ onClick: onArm })}
    />
  );
};
