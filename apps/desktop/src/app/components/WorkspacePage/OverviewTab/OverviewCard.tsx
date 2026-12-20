import type { ReactNode } from 'react';
import { Button, ICON_SIZE, StudioWidget } from '@goodboy/ui';
import type { IconGlyph } from '@goodboy/ui/icons';
import { actionIntentOf } from '../../../../features/actions/actionIntentOf';

type Props = {
  readonly title: string;
  readonly icon: IconGlyph;
  readonly actionLabel: string;
  readonly onAction: () => void;
  readonly className?: string;
  readonly children: ReactNode;
};

export const OverviewCard = ({
  title,
  icon: Icon,
  actionLabel,
  onAction,
  className,
  children,
}: Props) => (
  <StudioWidget
    label={title}
    icon={<Icon size={ICON_SIZE.control} aria-hidden />}
    action={
      <Button
        variant="ghost"
        size="xs"
        intent={actionIntentOf({ verb: actionLabel })}
        onClick={onAction}
      >
        {actionLabel}
      </Button>
    }
    {...(className !== undefined && { className })}
  >
    {children}
  </StudioWidget>
);
