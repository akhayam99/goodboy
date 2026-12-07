import type { ReactNode } from 'react';
import { Button, cn } from '@goodboy/ui';
import { COMPOSER_SETTING_LOOK } from './COMPOSER_SETTING_LOOK';

type Props = {
  readonly name: string;
  readonly isOpen: boolean;
  readonly isChanged?: boolean;
  readonly isDisabled?: boolean;
  readonly icon?: ReactNode;
  readonly onClick: () => void;
  readonly children: ReactNode;
};

export const ComposerSettingTrigger = ({
  name,
  isOpen,
  isChanged = false,
  isDisabled = false,
  icon,
  onClick,
  children,
}: Props) => (
  <Button
    variant="quiet"
    size="xs"
    aria-haspopup="dialog"
    aria-expanded={isOpen}
    aria-label={name}
    disabled={isDisabled}
    data-composer-setting=""
    data-setting-changed={isChanged ? '' : undefined}
    className={cn(COMPOSER_SETTING_LOOK.trigger, isChanged && COMPOSER_SETTING_LOOK.changed)}
    onClick={onClick}
  >
    {icon}
    <span className="min-w-0 truncate">{children}</span>
  </Button>
);
