import type { FocusEventHandler, ReactNode, Ref } from 'react';
import { DISABLED, cn, tintClasses } from '@goodboy/ui';
import { PromptDropOverlay } from '../PromptField/PromptDropOverlay';

type Drop = {
  readonly isDragging: boolean;
};

type Props = {
  readonly surfaceRef?: Ref<HTMLDivElement>;
  readonly drop?: Drop;
  readonly isDisabled?: boolean;
  readonly isJoinedAbove?: boolean;
  readonly kind?: string;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onFocus?: FocusEventHandler<HTMLDivElement>;
  readonly onBlur?: FocusEventHandler<HTMLDivElement>;
};

export const ComposerSurface = ({
  surfaceRef,
  drop,
  isDisabled = false,
  isJoinedAbove = false,
  kind,
  className,
  children,
  onFocus,
  onBlur,
}: Props) => (
  <div
    ref={surfaceRef}
    onFocus={onFocus}
    onBlur={onBlur}
    data-composer-surface=""
    data-drop-composer={drop === undefined ? undefined : true}
    data-prompt-field={kind}
    className={cn(
      '@container/prompt relative flex min-w-0 flex-col rounded-frame border transition-all',
      isJoinedAbove && 'rounded-t-none',
      drop?.isDragging === true
        ? cn(tintClasses('primary').bgSoft, 'border-primary')
        : cn(
            'border-border-soft bg-subtle hover:border-border',
            'focus-within:border-border-strong focus-within:shadow-xl',
          ),
      isDisabled && DISABLED,
      className,
    )}
  >
    {drop === undefined ? null : <PromptDropOverlay isDragging={drop.isDragging} />}
    {children}
  </div>
);
