import type { ReactNode } from 'react';
import { InteractiveRow, cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly onOpen: () => void;
  readonly className?: string;
  readonly itemClassName?: string;
  readonly frameClassName?: string;
  readonly children: ReactNode;
};

export const OverviewRow = ({
  label,
  onOpen,
  className = 'flex min-w-0 items-center gap-default px-2 py-1',
  itemClassName,
  frameClassName,
  children,
}: Props) => (
  <li data-overview-row="" className={cn('min-w-0', itemClassName)}>
    <InteractiveRow
      label={label}
      isSelected={false}
      onOpen={onOpen}
      className={className}
      {...(frameClassName !== undefined && { frameClassName })}
    >
      {children}
    </InteractiveRow>
  </li>
);
