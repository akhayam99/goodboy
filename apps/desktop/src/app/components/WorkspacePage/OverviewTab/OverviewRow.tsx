import type { ReactNode } from 'react';
import { InteractiveRow, cn } from '@goodboy/ui';
import { ObjectMenuTrigger } from '../../../../features/actions/ObjectMenuTrigger';

type Props = {
  readonly label: string;
  readonly name: string;
  readonly openLabel: string;
  readonly onOpen: () => void;
  readonly className?: string;
  readonly itemClassName?: string;
  readonly frameClassName?: string;
  readonly children: ReactNode;
};

export const OverviewRow = ({
  label,
  name,
  openLabel,
  onOpen,
  className = 'flex min-w-0 items-center gap-default px-2 py-1',
  itemClassName,
  frameClassName,
  children,
}: Props) => (
  <li className={cn('min-w-0', itemClassName)}>
    <ObjectMenuTrigger
      target={{ kind: 'item', facts: { name, openLabel, onOpen } }}
      anchorKey={`overview:${label}`}
    >
      {(menu) => (
        <InteractiveRow
          label={label}
          isSelected={false}
          onOpen={onOpen}
          menu={menu}
          className={className}
          {...(frameClassName !== undefined && { frameClassName })}
        >
          {children}
        </InteractiveRow>
      )}
    </ObjectMenuTrigger>
  </li>
);
