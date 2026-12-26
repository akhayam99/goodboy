import { ArrowUp, Square } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, IconButton, tintClasses } from '@goodboy/ui';
import { NAMES } from '../../utils/names';

type SendStopControlStop = {
  readonly isStopping: boolean;
  readonly label?: string;
  readonly onStop: () => void;
};

type Props = {
  readonly canSend: boolean;
  readonly disabledReason?: string;
  readonly stop?: SendStopControlStop;
  readonly label?: string;
  readonly hint?: string;
  readonly onSend: () => void;
};

const SEND_READY = cn(
  tintClasses('primary').solid,
  'hover:bg-primary-solid-hover hover:text-on-primary',
);

const SEND_IDLE = 'bg-fill text-faint-foreground hover:bg-fill hover:text-faint-foreground';

const STOP = 'bg-fill text-foreground hover:bg-hover';

export const SendStopControl = ({
  canSend,
  disabledReason,
  stop,
  label = NAMES.send,
  hint,
  onSend,
}: Props) => {
  if (stop !== undefined) {
    return (
      <IconButton
        icon={Square}
        iconSize={ICON_SIZE.row}
        label={stop.isStopping ? NAMES.stopping : (stop.label ?? NAMES.stop)}
        tooltip={stop.label ?? NAMES.stop}
        busy={stop.isStopping}
        onClick={stop.onStop}
        className={STOP}
      />
    );
  }

  const isReasonShown = !canSend && disabledReason !== undefined;

  return (
    <IconButton
      icon={ArrowUp}
      label={label}
      tooltip={isReasonShown ? disabledReason : hint}
      shortcut={isReasonShown ? undefined : 'composer.send'}
      disabled={!canSend}
      data-demo-anchor="composer-send"
      onClick={onSend}
      className={canSend ? SEND_READY : SEND_IDLE}
    />
  );
};
