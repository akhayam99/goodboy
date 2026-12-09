import type { ReactNode } from 'react';
import { Button, cn, tintClasses } from '@goodboy/ui';
import { COMPOSER_SETTING_LOOK } from './COMPOSER_SETTING_LOOK';

const MARK_TINT = tintClasses('info');

type Props = {
  readonly name: string;
  readonly isOpen: boolean;
  readonly isChanged?: boolean;
  readonly isMarked?: boolean;
  readonly isDisabled?: boolean;
  readonly isLink?: boolean;
  readonly icon?: ReactNode;
  readonly onClick: () => void;
  readonly children: ReactNode;
};

export const ComposerSettingTrigger = ({
  name,
  isOpen,
  isChanged = false,
  isMarked = false,
  isDisabled = false,
  isLink = false,
  icon,
  onClick,
  children,
}: Props) => (
  <Button
    variant="quiet"
    size="xs"
    aria-haspopup={isLink ? undefined : 'dialog'}
    aria-expanded={isLink ? undefined : isOpen}
    aria-label={name}
    disabled={isDisabled}
    data-composer-setting=""
    data-setting-changed={isChanged ? '' : undefined}
    className={cn(COMPOSER_SETTING_LOOK.trigger, isChanged && COMPOSER_SETTING_LOOK.changed)}
    onClick={onClick}
  >
    {icon}
    <span className="min-w-0 truncate">{children}</span>
    {isMarked ? (
      <span
        aria-hidden
        data-composer-setting-mark=""
        className={cn('size-1.5 shrink-0 rounded-full', MARK_TINT.dot)}
      />
    ) : null}
  </Button>
);
