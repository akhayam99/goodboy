import type { ComponentProps, ReactNode } from 'react';
import { AnchoredPopover, FieldError, Tooltip, cn, type DropdownController } from '@goodboy/ui';
import { COMPOSER_SETTING_LOOK } from './COMPOSER_SETTING_LOOK';
import { ComposerSettingTrigger } from './ComposerSettingTrigger';

type Props = {
  readonly dropdown: DropdownController;
  readonly name: string;
  readonly title: string;
  readonly icon?: ReactNode;
  readonly value: ReactNode;
  readonly isChanged?: boolean;
  readonly isMarked?: boolean;
  readonly onToggle?: () => void;
  readonly isDisabled?: boolean;
  readonly tooltip?: string;
  readonly shortcut?: ComponentProps<typeof Tooltip>['shortcut'];
  readonly foot?: string | null;
  readonly error?: string | null;
  readonly className?: string;
  readonly children: ReactNode;
};

export const ComposerSetting = ({
  dropdown,
  name,
  title,
  icon,
  value,
  isChanged = false,
  isMarked = false,
  onToggle,
  isDisabled = false,
  tooltip,
  shortcut,
  foot = null,
  error = null,
  className,
  children,
}: Props) => {
  const trigger = (
    <ComposerSettingTrigger
      name={name}
      isOpen={dropdown.open}
      isChanged={isChanged}
      isMarked={isMarked}
      isDisabled={isDisabled}
      icon={icon}
      onClick={onToggle ?? dropdown.toggle}
    >
      {value}
    </ComposerSettingTrigger>
  );
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={title}
      anchorClassName="inline-flex min-w-0"
      className={cn(COMPOSER_SETTING_LOOK.popover, className)}
      trigger={
        tooltip === undefined ? (
          trigger
        ) : (
          <Tooltip content={tooltip} shortcut={shortcut} isSuppressed={dropdown.open}>
            {trigger}
          </Tooltip>
        )
      }
    >
      {children}
      {error === null ? null : (
        <FieldError id={`${name}-error`} error={error} className="px-3 pb-2" />
      )}
      {foot === null ? null : (
        <p data-composer-setting-foot="" className="px-3 pb-2 text-meta text-faint-foreground">
          {foot}
        </p>
      )}
    </AnchoredPopover>
  );
};
