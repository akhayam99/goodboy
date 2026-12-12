import { IconButton } from '@goodboy/ui';
import { PinOff } from '@goodboy/ui/icons';
import { portAnchorKey } from './portAnchorKey';
import type { PortActionTarget } from './types';
import { useActionControls } from './useActionControls';

type Props = {
  readonly target: PortActionTarget;
};

export const PortUnpinControl = ({ target }: Props) => {
  const controls = useActionControls({ target, anchorKey: portAnchorKey({ target }) });
  const unpin = controls.actions.find((action) => action.id === 'port.unpin') ?? null;
  if (unpin === null || target.facts.port === null) {
    return null;
  }
  return (
    <IconButton
      icon={PinOff}
      label={`${unpin.label} :${target.facts.port}`}
      variant="ghost"
      size="sm"
      onClick={() => controls.trigger({ actionId: unpin.id })}
    />
  );
};
