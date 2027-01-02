import { useState } from 'react';
import { IconButton, type MenuTriggerSize } from '@goodboy/ui';
import { ArmedActionPopover } from '../../../../shared/components/HeaderConfirm/ArmedActionPopover';
import type { ArmedAction } from '../../../../shared/components/HeaderConfirm/armedAction';
import type { ResolvedAction } from '../../types';

type Props = {
  readonly action: ResolvedAction;
  readonly size: MenuTriggerSize;
  readonly isDisabled: boolean;
  readonly onRun: () => Promise<void>;
};

const BUTTON_SIZE = { compact: 'xs', control: 'sm' } as const satisfies Record<
  MenuTriggerSize,
  string
>;

export const LoneVerbButton = ({ action, size, isDisabled, onRun }: Props) => {
  const [armed, setArmed] = useState<ArmedAction | null>(null);
  const hasConfirm = action.confirm !== null;
  return (
    <ArmedActionPopover
      armed={armed}
      onClose={() => setArmed(null)}
      trigger={() => (
        <IconButton
          icon={action.icon}
          label={action.ariaLabel ?? action.label}
          tooltip={action.blockedReason ?? action.label}
          size={BUTTON_SIZE[size]}
          busy={action.isBusy}
          disabled={isDisabled || action.blockedReason !== null}
          aria-haspopup={hasConfirm ? 'dialog' : undefined}
          aria-expanded={hasConfirm ? armed !== null : undefined}
          onClick={(event) => {
            event.stopPropagation();
            if (hasConfirm) {
              setArmed({ action, run: onRun });
              return;
            }
            void onRun();
          }}
        />
      )}
    />
  );
};
