import type { ReactNode } from 'react';
import { InteractiveRow } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly onOpen: () => void;
  readonly className?: string;
  readonly children: ReactNode;
};

export const OverviewRow = ({
  label,
  onOpen,
  className = 'flex min-w-0 items-center gap-default px-2 py-1',
  children,
}: Props) => (
  <li className="min-w-0">
    <InteractiveRow label={label} isSelected={false} onOpen={onOpen} className={className}>
      {children}
    </InteractiveRow>
  </li>
);
